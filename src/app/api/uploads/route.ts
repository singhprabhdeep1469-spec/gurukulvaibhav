import { NextResponse } from "next/server";
import { z } from "zod";
import { assertPermission, assertUser } from "@/lib/auth/guards";
import { buildKey, sniffMatches, storage, UPLOAD_RULES, UPLOADS_MESSAGE, uploadsUnavailable } from "@/lib/storage";
import { enforceRateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { handleApiError, jsonError } from "@/lib/api";

const KINDS = {
  avatar: { rule: "image", prefix: "avatars", permission: null },
  cover: { rule: "image", prefix: "covers", permission: "content:manage" },
  instructor: { rule: "image", prefix: "instructors", permission: "instructors:manage" },
  category: { rule: "image", prefix: "categories", permission: "content:manage" },
  site: { rule: "image", prefix: "site", permission: "site:manage" },
  resource: { rule: "document", prefix: "resources", permission: "content:manage" },
  caption: { rule: "document", prefix: "captions", permission: "content:manage" },
  audio: { rule: "document", prefix: "audio", permission: "content:manage" },
} as const;

/**
 * Small-file upload (images, PDFs, audio, captions) with server-side validation:
 * permission per kind, size limit, MIME whitelist and magic-byte sniffing. Large videos never come
 * through here — they go straight to the video provider via direct upload URLs.
 */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const kind = z.enum(Object.keys(KINDS) as [keyof typeof KINDS]).parse(form.get("kind"));
    const cfg = KINDS[kind];
    const user = cfg.permission ? await assertPermission(cfg.permission) : await assertUser();
    await enforceRateLimit(`upload:${user.id}`, 60, 3600);
    if (uploadsUnavailable()) return jsonError(503, UPLOADS_MESSAGE);
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError(400, "No file provided");
    const rule = UPLOAD_RULES[cfg.rule];
    // Some browsers send no MIME type for .vtt/.m4a — infer from the extension (content is still sniffed below).
    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const type = file.type || ({ vtt: "text/vtt", m4a: "audio/x-m4a", mp3: "audio/mpeg", pdf: "application/pdf" } as Record<string, string>)[ext] || "";
    if (!(rule.types as readonly string[]).includes(type)) return jsonError(415, `Unsupported file type (${type || "unknown"})`);
    if (file.size > rule.maxBytes) return jsonError(413, `File too large (max ${Math.round(rule.maxBytes / 1024 / 1024)} MB)`);
    const buf = Buffer.from(await file.arrayBuffer());
    if (!sniffMatches(buf, type)) return jsonError(415, "File content does not match its type");
    const key = buildKey(cfg.prefix, file.name);
    await storage().put(key, buf, type);
    if (cfg.permission) await audit(user.id, "file.upload", "File", key, { kind, name: file.name, size: file.size });
    return NextResponse.json({ key, url: rule.visibility === "public" ? storage().publicUrl(key) : null, mimeType: type, size: file.size, name: file.name });
  } catch (e) {
    return handleApiError(e);
  }
}
