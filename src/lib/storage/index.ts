import "server-only";
import { createHmac, timingSafeEqual, randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import { isServerless } from "@/lib/site-url";

export type Visibility = "public" | "private";

export interface StorageProvider {
  readonly kind: "local" | "s3";
  /** Upload bytes from the server (small files: images, PDFs). */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** URL for publicly visible objects (covers, avatars). */
  publicUrl(key: string): string;
  /** Short-lived URL for private objects (PDFs, audio) — only call after an access check. */
  signedDownloadUrl(key: string, expiresInSec?: number, downloadName?: string): Promise<string>;
  /** Presigned URL so the browser can upload large files directly. */
  presignedUpload(key: string, contentType: string, expiresInSec?: number): Promise<{ url: string; method: "PUT"; headers: Record<string, string> }>;
  delete(key: string): Promise<void>;
}

export const LOCAL_STORAGE_ROOT = path.join(process.cwd(), "storage");

/** Vercel and Netlify have no lasting disk, so files need S3/R2 there. */
export const uploadsUnavailable = () => env().STORAGE_PROVIDER === "local" && isServerless();
export const UPLOADS_MESSAGE = "Uploads are not connected yet. Add file storage first (docs/DEPLOYMENT.md, step 4).";

/** HMAC helpers used by the local provider (and local video) for signed, expiring URLs. */
export function signPayload(payload: string) {
  return createHmac("sha256", env().AUTH_SECRET).update(payload).digest("base64url");
}
export function verifySignature(payload: string, sig: string) {
  const expected = Buffer.from(signPayload(payload));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function safeKey(key: string) {
  const normalized = path.posix.normalize(key).replace(/^\/+/, "");
  if (normalized.startsWith("..") || normalized.includes("\0")) throw new Error("Invalid storage key");
  return normalized;
}

class LocalStorageProvider implements StorageProvider {
  readonly kind = "local" as const;
  private file(key: string) {
    return path.join(LOCAL_STORAGE_ROOT, safeKey(key));
  }
  async put(key: string, body: Buffer) {
    const f = this.file(key);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, body);
  }
  publicUrl(key: string) {
    return `/api/files/public/${safeKey(key)}`;
  }
  async signedDownloadUrl(key: string, expiresInSec = 600, downloadName?: string) {
    const exp = Math.floor(Date.now() / 1000) + expiresInSec;
    const k = safeKey(key);
    const sig = signPayload(`${k}:${exp}`);
    const qs = new URLSearchParams({ exp: String(exp), sig, ...(downloadName ? { name: downloadName } : {}) });
    return `/api/files/private/${k}?${qs}`;
  }
  async presignedUpload(key: string, contentType: string, expiresInSec = 3600) {
    const exp = Math.floor(Date.now() / 1000) + expiresInSec;
    const k = safeKey(key);
    const sig = signPayload(`upload:${k}:${exp}`);
    return { url: `/api/files/upload/${k}?exp=${exp}&sig=${sig}`, method: "PUT" as const, headers: { "Content-Type": contentType } };
  }
  async delete(key: string) {
    await fs.rm(this.file(key), { force: true });
  }
  async read(key: string) {
    return fs.readFile(this.file(key));
  }
  filePath(key: string) {
    return this.file(key);
  }
}

class S3StorageProvider implements StorageProvider {
  readonly kind = "s3" as const;
  private client: S3Client;
  constructor(private bucket: string, private publicBase: string | undefined) {
    const e = env();
    this.client = new S3Client({
      region: e.S3_REGION,
      endpoint: e.S3_ENDPOINT,
      forcePathStyle: Boolean(e.S3_ENDPOINT),
      credentials: { accessKeyId: e.S3_ACCESS_KEY_ID!, secretAccessKey: e.S3_SECRET_ACCESS_KEY! },
    });
  }
  async put(key: string, body: Buffer, contentType: string) {
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: safeKey(key), Body: body, ContentType: contentType }));
  }
  publicUrl(key: string) {
    if (!this.publicBase) throw new Error("S3_PUBLIC_BASE_URL is required for public objects");
    return `${this.publicBase.replace(/\/$/, "")}/${safeKey(key)}`;
  }
  async signedDownloadUrl(key: string, expiresInSec = 600, downloadName?: string) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: safeKey(key),
        ResponseContentDisposition: downloadName ? `attachment; filename="${downloadName.replace(/"/g, "")}"` : undefined,
      }),
      { expiresIn: expiresInSec },
    );
  }
  async presignedUpload(key: string, contentType: string, expiresInSec = 3600) {
    const url = await getSignedUrl(this.client, new PutObjectCommand({ Bucket: this.bucket, Key: safeKey(key), ContentType: contentType }), { expiresIn: expiresInSec });
    return { url, method: "PUT" as const, headers: { "Content-Type": contentType } };
  }
  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }));
  }
}

let instance: StorageProvider | null = null;
export function storage(): StorageProvider {
  if (instance) return instance;
  const e = env();
  if (e.STORAGE_PROVIDER === "s3") {
    if (!e.S3_BUCKET || !e.S3_ACCESS_KEY_ID || !e.S3_SECRET_ACCESS_KEY) throw new Error("S3 storage selected but S3_* variables are missing");
    instance = new S3StorageProvider(e.S3_BUCKET, e.S3_PUBLIC_BASE_URL);
  } else {
    instance = new LocalStorageProvider();
  }
  return instance;
}

export function localStorageProvider() {
  return new LocalStorageProvider();
}

// ── Upload validation ──
export const UPLOAD_RULES = {
  image: { types: ["image/jpeg", "image/png", "image/webp", "image/avif"], maxBytes: 5 * 1024 * 1024, visibility: "public" as Visibility },
  document: {
    types: ["application/pdf", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "text/vtt", "image/png", "image/jpeg"],
    maxBytes: 100 * 1024 * 1024,
    visibility: "private" as Visibility,
  },
} as const;

/** Verify the file's magic bytes match its declared type — never trust the client's MIME type alone. */
export function sniffMatches(buf: Buffer, mime: string) {
  const hex = buf.subarray(0, 12).toString("hex");
  switch (mime) {
    case "image/jpeg":
      return hex.startsWith("ffd8ff");
    case "image/png":
      return hex.startsWith("89504e47");
    case "image/webp":
      return hex.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP";
    case "image/avif":
      return buf.subarray(4, 12).toString().startsWith("ftypavi");
    case "application/pdf":
      return buf.subarray(0, 5).toString() === "%PDF-";
    case "audio/mpeg":
      return hex.startsWith("494433") || hex.startsWith("fffb") || hex.startsWith("fff3") || hex.startsWith("fff2");
    case "text/vtt":
      return buf.subarray(0, 9).toString().replace(/^\uFEFF/, "").startsWith("WEBVTT");
    default:
      return true; // container formats (mp4/wav) — size/type limits still apply
  }
}

export function buildKey(prefix: string, filename: string) {
  const ext = path.extname(filename).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 8);
  return `${prefix}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}${ext}`;
}
