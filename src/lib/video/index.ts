import "server-only";
import type { VideoAsset, VideoProviderKind } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { CloudflareStreamProvider } from "./cloudflare";
import { ExternalVideoProvider, LocalVideoProvider } from "./local";
import { MuxProvider } from "./mux";
import { S3VideoProvider } from "./s3";
import type { AssetUpdate, VideoProvider } from "./types";

export type { VideoProvider, Playback, DirectUpload } from "./types";

const registry: Partial<Record<VideoProviderKind, VideoProvider>> = {};

export function videoProvider(kind: VideoProviderKind): VideoProvider {
  if (registry[kind]) return registry[kind]!;
  const p: VideoProvider =
    kind === "MUX" ? new MuxProvider()
    : kind === "CLOUDFLARE" ? new CloudflareStreamProvider()
    : kind === "S3" ? new S3VideoProvider()
    : kind === "LOCAL" ? new LocalVideoProvider()
    : new ExternalVideoProvider();
  registry[kind] = p;
  return p;
}

/** The provider used for new uploads, from VIDEO_PROVIDER. */
export function defaultUploadProvider(): VideoProviderKind {
  const map = { local: "LOCAL", mux: "MUX", cloudflare: "CLOUDFLARE", s3: "S3" } as const;
  return map[env().VIDEO_PROVIDER];
}

export async function applyAssetUpdate(asset: VideoAsset, update: AssetUpdate) {
  const clean = Object.fromEntries(Object.entries(update).filter(([, v]) => v !== undefined)) as AssetUpdate;
  const updated = await db.videoAsset.update({ where: { id: asset.id }, data: clean });
  // Keep lesson/course durations in sync once we know the real duration.
  if (clean.durationSec && clean.durationSec > 0) {
    const lessons = await db.lesson.findMany({ where: { videoAssetId: asset.id }, select: { id: true, courseId: true } });
    if (lessons.length) {
      await db.lesson.updateMany({ where: { videoAssetId: asset.id }, data: { durationSec: clean.durationSec } });
      const { recomputeCourseStats } = await import("@/lib/course-stats");
      for (const courseId of new Set(lessons.map((l) => l.courseId))) await recomputeCourseStats(courseId);
    }
  }
  return updated;
}

export async function syncAsset(asset: VideoAsset) {
  const update = await videoProvider(asset.provider).sync(asset);
  if (Object.keys(update).length === 0) return asset;
  return applyAssetUpdate(asset, update);
}
