import { createHmac, timingSafeEqual } from "crypto";
import { SignJWT, importJWK } from "jose";
import type { VideoAsset } from "@prisma/client";
import { env } from "@/lib/env";
import type { AssetUpdate, DirectUpload, Playback, VideoProvider, WebhookResult } from "./types";

const BASIC_UPLOAD_LIMIT = 200 * 1024 * 1024; // Cloudflare basic direct uploads accept up to 200 MB

export class CloudflareStreamProvider implements VideoProvider {
  readonly kind = "CLOUDFLARE" as const;
  readonly supportsSignedPlayback = true;

  private base() {
    const e = env();
    if (!e.CLOUDFLARE_ACCOUNT_ID || !e.CLOUDFLARE_STREAM_API_TOKEN) throw new Error("Cloudflare Stream is not configured");
    return `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/stream`;
  }
  private headers(extra?: Record<string, string>) {
    return { Authorization: `Bearer ${env().CLOUDFLARE_STREAM_API_TOKEN}`, ...extra };
  }
  private async api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(this.base() + path, { ...init, headers: this.headers({ "Content-Type": "application/json", ...(init?.headers as Record<string, string>) }), cache: "no-store" });
    const json = (await res.json()) as { success: boolean; result: T; errors?: { message: string }[] };
    if (!res.ok || !json.success) throw new Error(`Cloudflare Stream: ${json.errors?.map((e) => e.message).join("; ") ?? res.status}`);
    return json.result;
  }
  private host() {
    const code = env().CLOUDFLARE_STREAM_CUSTOMER_CODE;
    if (!code) throw new Error("CLOUDFLARE_STREAM_CUSTOMER_CODE is required for playback");
    return `https://customer-${code}.cloudflarestream.com`;
  }

  async createDirectUpload(opts: { assetRowId: string; title: string; sizeBytes: number }): Promise<DirectUpload> {
    if (opts.sizeBytes <= BASIC_UPLOAD_LIMIT) {
      const r = await this.api<{ uploadURL: string; uid: string }>("/direct_upload", {
        method: "POST",
        body: JSON.stringify({ maxDurationSeconds: 6 * 3600, requireSignedURLs: true, meta: { name: opts.title, assetRowId: opts.assetRowId } }),
      });
      return { uploadUrl: r.uploadURL, method: "POST_FORM", providerAssetId: r.uid };
    }
    // Large files: create a resumable tus upload URL; the browser uploads directly with tus.
    const meta = (k: string, v: string) => `${k} ${Buffer.from(v).toString("base64")}`;
    const res = await fetch(`${this.base()}?direct_user=true`, {
      method: "POST",
      headers: this.headers({
        "Tus-Resumable": "1.0.0",
        "Upload-Length": String(opts.sizeBytes),
        "Upload-Metadata": [meta("name", opts.title), meta("requiresignedurls", "true"), meta("maxDurationSeconds", String(6 * 3600))].join(","),
      }),
    });
    const location = res.headers.get("location");
    const uid = res.headers.get("stream-media-id");
    if (!res.ok || !location) throw new Error(`Cloudflare tus init failed: ${res.status}`);
    return { uploadUrl: location, method: "TUS", providerAssetId: uid ?? undefined };
  }

  private fromVideo(v: { uid: string; readyToStream: boolean; duration: number; thumbnail?: string; status?: { state: string; errorReasonText?: string }; input?: { width: number; height: number } }): AssetUpdate {
    const state = v.status?.state;
    return {
      providerAssetId: v.uid,
      playbackId: v.uid,
      status: v.readyToStream ? "READY" : state === "error" ? "ERRORED" : state === "pendingupload" ? "WAITING_UPLOAD" : "PROCESSING",
      durationSec: v.duration > 0 ? Math.round(v.duration) : undefined,
      aspectRatio: v.input?.width ? `${v.input.width}:${v.input.height}` : undefined,
      errorMessage: v.status?.errorReasonText || null,
    };
  }

  async sync(asset: VideoAsset) {
    if (!asset.providerAssetId) return {};
    return this.fromVideo(await this.api(`/${asset.providerAssetId}`));
  }

  private async token(uid: string, ttlSec: number) {
    const e = env();
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    if (e.CLOUDFLARE_STREAM_SIGNING_KEY_ID && e.CLOUDFLARE_STREAM_SIGNING_JWK) {
      const jwk = JSON.parse(Buffer.from(e.CLOUDFLARE_STREAM_SIGNING_JWK, "base64").toString("utf8"));
      const key = await importJWK(jwk, "RS256");
      return new SignJWT({ sub: uid, kid: e.CLOUDFLARE_STREAM_SIGNING_KEY_ID, exp })
        .setProtectedHeader({ alg: "RS256", kid: e.CLOUDFLARE_STREAM_SIGNING_KEY_ID })
        .sign(key);
    }
    const r = await this.api<{ token: string }>(`/${uid}/token`, { method: "POST", body: JSON.stringify({ exp }) });
    return r.token;
  }

  async playback(asset: VideoAsset, { ttlSec }: { ttlSec: number }): Promise<Playback> {
    const uid = asset.playbackId ?? asset.providerAssetId;
    if (!uid) throw new Error("Asset has no Cloudflare uid");
    const id = asset.requireSignedUrls ? await this.token(uid, ttlSec) : uid;
    return {
      src: `${this.host()}/${id}/manifest/video.m3u8`,
      type: "application/x-mpegURL",
      poster: `${this.host()}/${id}/thumbnails/thumbnail.jpg`,
      expiresAt: Date.now() + ttlSec * 1000,
    };
  }

  async remove(asset: VideoAsset) {
    if (!asset.providerAssetId) return;
    await fetch(`${this.base()}/${asset.providerAssetId}`, { method: "DELETE", headers: this.headers() });
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookResult> {
    const secret = env().CLOUDFLARE_STREAM_WEBHOOK_SECRET;
    if (!secret) throw new Error("CLOUDFLARE_STREAM_WEBHOOK_SECRET not configured");
    const parts = Object.fromEntries((headers.get("webhook-signature") ?? "").split(",").map((p) => p.split("=") as [string, string]));
    const time = Number(parts.time);
    if (!time || Math.abs(Date.now() / 1000 - time) > 300) throw new Error("Stale webhook");
    const expected = createHmac("sha256", secret).update(`${parts.time}.${rawBody}`).digest("hex");
    if (!parts.sig1 || expected.length !== parts.sig1.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(parts.sig1))) throw new Error("Invalid signature");
    const v = JSON.parse(rawBody);
    return { eventId: `${v.uid}:${v.status?.state}:${time}`, type: `stream.${v.status?.state}`, match: { providerAssetId: v.uid }, update: this.fromVideo(v) };
  }
}
