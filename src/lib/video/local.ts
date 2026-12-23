import type { VideoAsset } from "@prisma/client";
import { signPayload } from "@/lib/storage";
import type { DirectUpload, Playback, VideoProvider } from "./types";

/**
 * Development provider: files live in ./storage/videos and stream through /api/media/local
 * with HMAC-signed, expiring URLs and HTTP Range support. Not for production scale.
 */
export class LocalVideoProvider implements VideoProvider {
  readonly kind = "LOCAL" as const;
  readonly supportsSignedPlayback = true;

  async createDirectUpload(opts: { assetRowId: string }): Promise<DirectUpload> {
    const key = `videos/${opts.assetRowId}.mp4`;
    const exp = Math.floor(Date.now() / 1000) + 6 * 3600;
    const sig = signPayload(`upload:${key}:${exp}`);
    return { uploadUrl: `/api/files/upload/${key}?exp=${exp}&sig=${sig}`, method: "PUT", providerAssetId: key };
  }

  async sync() {
    return {};
  }

  async playback(asset: VideoAsset, { ttlSec }: { ttlSec: number }): Promise<Playback> {
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    const sig = signPayload(`video:${asset.id}:${exp}`);
    return { src: `/api/media/local/${asset.id}?exp=${exp}&sig=${sig}`, type: "video/mp4", poster: asset.thumbnailUrl ?? undefined, expiresAt: exp * 1000 };
  }

  async remove() {}
}

/** Already-hosted media referenced by URL (e.g. imported from an existing CDN). */
export class ExternalVideoProvider implements VideoProvider {
  readonly kind = "EXTERNAL" as const;
  readonly supportsSignedPlayback = false;
  async createDirectUpload(): Promise<DirectUpload> {
    throw new Error("External videos are added by URL, not uploaded");
  }
  async sync() {
    return {};
  }
  async playback(asset: VideoAsset): Promise<Playback> {
    if (!asset.sourceUrl) throw new Error("External asset has no source URL");
    return { src: asset.sourceUrl, type: /\.m3u8(\?|$)/.test(asset.sourceUrl) ? "application/x-mpegURL" : "video/mp4", poster: asset.thumbnailUrl ?? undefined };
  }
  async remove() {}
}
