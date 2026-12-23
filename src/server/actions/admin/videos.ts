"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isServerless } from "@/lib/site-url";
import { type ActionResult, UserFacingError, zCheckbox, zOptional } from "@/lib/actions";
import { applyAssetUpdate, defaultUploadProvider, syncAsset, videoProvider, type DirectUpload } from "@/lib/video";
import { storage } from "@/lib/storage";
import { adminAction, fdObject } from "./_helpers";

const MAX_VIDEO_BYTES = 30 * 1024 * 1024 * 1024; // 30 GB

/** Step 1 of an upload: create the asset row and ask the provider for a direct-upload URL. Bytes never pass through our server (except in local dev). */
export async function createVideoUpload(input: { title: string; filename: string; sizeBytes: number; contentType: string }) {
  return adminAction<{ assetId: string; upload: DirectUpload }>("content:manage", async (ctx) => {
    const d = z.object({ title: z.string().trim().min(2).max(200), filename: z.string().max(255), sizeBytes: z.number().int().positive().max(MAX_VIDEO_BYTES), contentType: z.string().max(100) }).parse(input);
    if (d.contentType && !d.contentType.startsWith("video/")) throw new UserFacingError("Please choose a video file.");
    const provider = defaultUploadProvider();
    if (provider === "LOCAL" && isServerless()) throw new UserFacingError("Video uploads are not connected yet. Add a video service first (docs/DEPLOYMENT.md, step 4).");
    const asset = await db.videoAsset.create({ data: { title: d.title, provider, status: "WAITING_UPLOAD", originalFilename: d.filename, sizeBytes: BigInt(d.sizeBytes), createdById: ctx.userId } });
    try {
      const upload = await videoProvider(provider).createDirectUpload({ assetRowId: asset.id, title: d.title, filename: d.filename, sizeBytes: d.sizeBytes, contentType: d.contentType, origin: env().APP_URL });
      await db.videoAsset.update({ where: { id: asset.id }, data: { providerUploadId: upload.providerUploadId, providerAssetId: upload.providerAssetId } });
      await ctx.audit("video.upload_start", "VideoAsset", asset.id, { provider, filename: d.filename, size: d.sizeBytes });
      return { ok: true, data: { assetId: asset.id, upload } };
    } catch (e) {
      await db.videoAsset.update({ where: { id: asset.id }, data: { status: "ERRORED", errorMessage: e instanceof Error ? e.message.slice(0, 500) : "Upload could not start" } });
      throw new UserFacingError(`The video provider refused the upload: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  });
}

/** Step 2: the browser reports the upload finished (plus the duration it read from the file). */
export async function finishVideoUpload(assetId: string, durationSec: number | null) {
  return adminAction("content:manage", async (ctx) => {
    const asset = await db.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new UserFacingError("Video not found.");
    const dur = durationSec && Number.isFinite(durationSec) ? Math.round(durationSec) : undefined;
    if (asset.provider === "LOCAL" || asset.provider === "S3") {
      // No transcoding pipeline: the file is playable as soon as it is stored.
      await applyAssetUpdate(asset, { status: "READY", durationSec: dur });
    } else {
      await applyAssetUpdate(asset, { status: "PROCESSING", durationSec: dur });
      await syncAsset({ ...asset, status: "PROCESSING" }).catch(() => undefined); // webhook will finish it
    }
    await ctx.audit("video.upload_done", "VideoAsset", assetId);
    return { ok: true, message: "Upload complete." };
  }, ["/admin/videos"]);
}

export async function markVideoUploadFailed(assetId: string, message: string) {
  return adminAction("content:manage", async () => {
    await db.videoAsset.update({ where: { id: assetId }, data: { status: "ERRORED", errorMessage: message.slice(0, 500) } });
    return { ok: true };
  });
}

const externalSchema = z.object({
  title: z.string().trim().min(2).max(200),
  sourceUrl: z.string().trim().url("Enter a valid https URL").refine((u) => u.startsWith("https://") || u.startsWith("/"), "Use an https URL").max(2000),
  durationMin: z.coerce.number().min(0).max(1000).optional(),
});

export async function addExternalVideo(_: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const d = externalSchema.parse(fdObject(fd));
    const a = await db.videoAsset.create({ data: { title: d.title, provider: "EXTERNAL", sourceUrl: d.sourceUrl, status: "READY", requireSignedUrls: false, durationSec: Math.round((d.durationMin ?? 0) * 60), createdById: ctx.userId } });
    await ctx.audit("video.external_add", "VideoAsset", a.id, { url: d.sourceUrl });
    return { ok: true, message: "Video added.", data: { redirect: `/admin/videos/${a.id}` } };
  }, ["/admin/videos"]);
}

export async function syncVideo(assetId: string) {
  return adminAction("content:manage", async () => {
    const asset = await db.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new UserFacingError("Video not found.");
    const updated = await syncAsset(asset);
    return { ok: true, message: `Status: ${updated.status.toLowerCase().replace("_", " ")}` };
  });
}

const updateSchema = z.object({ title: z.string().trim().min(2).max(200), thumbnailUrl: zOptional(500), durationMin: z.coerce.number().min(0).max(1000).optional(), sourceUrl: zOptional(2000) });

export async function updateVideo(assetId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = updateSchema.parse(fdObject(fd));
    const asset = await db.videoAsset.findUniqueOrThrow({ where: { id: assetId } });
    await db.videoAsset.update({ where: { id: assetId }, data: { title: d.title, thumbnailUrl: d.thumbnailUrl, ...(asset.provider === "EXTERNAL" && d.sourceUrl ? { sourceUrl: d.sourceUrl } : {}) } });
    if (d.durationMin !== undefined && Math.round(d.durationMin * 60) !== asset.durationSec) await applyAssetUpdate(asset, { durationSec: Math.round(d.durationMin * 60) });
    await ctx.audit("video.update", "VideoAsset", assetId);
    return { ok: true, message: "Video saved." };
  }, ["/"]);
}

export async function deleteVideo(assetId: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const asset = await db.videoAsset.findUnique({ where: { id: assetId }, include: { _count: { select: { lessons: true, previewFor: true } } } });
    if (!asset) throw new UserFacingError("Video not found.");
    if (asset._count.lessons || asset._count.previewFor) throw new UserFacingError("This video is used by lessons. Detach it from them first.");
    await videoProvider(asset.provider).remove(asset).catch((e) => console.warn("[video] provider delete failed", e));
    await db.videoAsset.delete({ where: { id: assetId } });
    await ctx.audit("video.delete", "VideoAsset", assetId, { title: asset.title });
    return { ok: true, message: "Video deleted.", data: { redirect: "/admin/videos" } };
  }, ["/admin/videos"]);
}

const captionSchema = z.object({
  language: z.string().trim().regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/, "Use a language code like en or hi"),
  label: z.string().trim().min(2).max(60),
  storageKey: z.string().trim().startsWith("captions/", "Upload a .vtt file").max(500),
  isDefault: zCheckbox,
});

export async function addCaption(assetId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = captionSchema.parse(fdObject(fd));
    await db.$transaction(async (tx) => {
      if (d.isDefault) await tx.captionTrack.updateMany({ where: { videoAssetId: assetId }, data: { isDefault: false } });
      await tx.captionTrack.upsert({ where: { videoAssetId_language: { videoAssetId: assetId, language: d.language } }, update: { ...d, url: null }, create: { ...d, videoAssetId: assetId } });
    });
    await ctx.audit("caption.save", "VideoAsset", assetId, { language: d.language });
    return { ok: true, message: "Captions saved." };
  });
}

export async function deleteCaption(captionId: string) {
  return adminAction("content:manage", async (ctx) => {
    const c = await db.captionTrack.delete({ where: { id: captionId } });
    if (c.storageKey) await storage().delete(c.storageKey).catch(() => undefined);
    await ctx.audit("caption.delete", "VideoAsset", c.videoAssetId, { language: c.language });
    return { ok: true, message: "Captions removed." };
  });
}
