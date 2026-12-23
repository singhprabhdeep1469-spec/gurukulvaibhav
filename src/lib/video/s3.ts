import type { VideoAsset } from "@prisma/client";
import { env } from "@/lib/env";
import { storage } from "@/lib/storage";
import type { DirectUpload, Playback, VideoProvider } from "./types";

/**
 * Videos stored in S3 / R2.
 * - MP4 files are played through short-lived presigned URLs (private bucket).
 * - HLS packages (.m3u8 + segments, e.g. produced by MediaConvert/ffmpeg) are served through
 *   VIDEO_CDN_BASE_URL (CloudFront / R2 custom domain). Protect that CDN with signed cookies or a
 *   token-auth worker if the content must stay private.
 */
export class S3VideoProvider implements VideoProvider {
  readonly kind = "S3" as const;
  readonly supportsSignedPlayback = true;

  async createDirectUpload(opts: { assetRowId: string; filename: string; contentType: string }): Promise<DirectUpload> {
    const ext = opts.filename.toLowerCase().endsWith(".mov") ? ".mov" : ".mp4";
    const key = `videos/${opts.assetRowId}${ext}`;
    const up = await storage().presignedUpload(key, opts.contentType || "video/mp4", 6 * 3600);
    return { uploadUrl: up.url, method: "PUT", headers: up.headers, providerAssetId: key };
  }

  async sync() {
    return {}; // status is set when the browser confirms the upload completed
  }

  async playback(asset: VideoAsset, { ttlSec }: { ttlSec: number }): Promise<Playback> {
    const key = asset.providerAssetId!;
    if (key.endsWith(".m3u8")) {
      const cdn = env().VIDEO_CDN_BASE_URL;
      if (!cdn) throw new Error("VIDEO_CDN_BASE_URL is required for HLS from S3");
      return { src: `${cdn.replace(/\/$/, "")}/${key}`, type: "application/x-mpegURL", poster: asset.thumbnailUrl ?? undefined };
    }
    return { src: await storage().signedDownloadUrl(key, ttlSec), type: "video/mp4", poster: asset.thumbnailUrl ?? undefined, expiresAt: Date.now() + ttlSec * 1000 };
  }

  async remove(asset: VideoAsset) {
    if (asset.providerAssetId) await storage().delete(asset.providerAssetId);
  }
}
