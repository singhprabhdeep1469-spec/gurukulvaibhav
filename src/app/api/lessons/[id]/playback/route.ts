import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { ensureEnrollment, getLessonAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { videoProvider } from "@/lib/video";
import { storage } from "@/lib/storage";
import { handleApiError, jsonError } from "@/lib/api";
import { enforceRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const TTL = 6 * 3600;

/** Mints a short-lived playback source after a server-side access check. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();
    await enforceRateLimit(`playback:${user?.id ?? await clientIp()}`, 120, 60);
    const access = await getLessonAccess(user, id);
    if (!access.lesson) return jsonError(404, "Lesson not found");
    if (!access.canWatch) return jsonError(user ? 403 : 401, user ? "This lesson requires enrolment or membership." : "Please sign in.");
    if (user) await ensureEnrollment(user.id, access.lesson.courseId, access.reason);

    const lesson = await db.lesson.findUniqueOrThrow({ where: { id }, include: { videoAsset: { include: { captions: true } } } });
    const asset = lesson.videoAsset;
    if (!asset) return jsonError(404, "No video for this lesson");
    if (asset.status !== "READY") return jsonError(409, "This video is still processing. Please check back shortly.");

    const playback = await videoProvider(asset.provider).playback(asset, { ttlSec: TTL });
    const captions = await Promise.all(
      asset.captions.map(async (c) => ({
        language: c.language,
        label: c.label,
        isDefault: c.isDefault,
        src: c.storageKey ? await storage().signedDownloadUrl(c.storageKey, TTL) : c.url!,
      })),
    );
    const progress = user ? await db.lessonProgress.findUnique({ where: { userId_lessonId: { userId: user.id, lessonId: id } } }) : null;
    return NextResponse.json(
      { ...playback, captions, resumeAt: progress && !progress.completed ? progress.positionSec : 0, durationSec: asset.durationSec || lesson.durationSec },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return handleApiError(e);
  }
}
