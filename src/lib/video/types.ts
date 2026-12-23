import type { VideoAsset, VideoProviderKind, VideoStatus } from "@prisma/client";

export type DirectUpload = {
  /** Where the browser sends the file. */
  uploadUrl: string;
  /** PUT = single request body, POST_FORM = multipart "file" field, TUS = resumable tus protocol */
  method: "PUT" | "POST_FORM" | "TUS";
  headers?: Record<string, string>;
  providerUploadId?: string;
  providerAssetId?: string;
};

export type AssetUpdate = Partial<{
  status: VideoStatus;
  durationSec: number;
  playbackId: string;
  providerAssetId: string;
  thumbnailUrl: string;
  aspectRatio: string;
  errorMessage: string | null;
}>;

export type Playback = {
  src: string;
  type: "application/x-mpegURL" | "video/mp4";
  poster?: string;
  expiresAt?: number;
};

export type WebhookResult = {
  eventId: string;
  type: string;
  /** Identify the asset by any of these. */
  match: { providerAssetId?: string; providerUploadId?: string; assetRowId?: string };
  update: AssetUpdate;
} | null;

export interface VideoProvider {
  readonly kind: VideoProviderKind;
  readonly supportsSignedPlayback: boolean;
  createDirectUpload(opts: { assetRowId: string; title: string; filename: string; sizeBytes: number; contentType: string; origin: string }): Promise<DirectUpload>;
  /** Pull the latest state from the provider (used after upload and as webhook fallback). */
  sync(asset: VideoAsset): Promise<AssetUpdate>;
  /** Mint a playback source. Callers MUST check access first. */
  playback(asset: VideoAsset, opts: { ttlSec: number }): Promise<Playback>;
  remove(asset: VideoAsset): Promise<void>;
  verifyWebhook?(rawBody: string, headers: Headers): Promise<WebhookResult>;
}
