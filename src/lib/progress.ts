import "server-only";
import { db } from "@/lib/db";
import { issueCertificateIfEligible } from "@/lib/certificates";

/** Max seconds credited per heartbeat (client sends one every ~15s); protects stats from tampering. */
export const MAX_HEARTBEAT_CREDIT = 45;
export const AUTO_COMPLETE_RATIO = 0.9;

/** Calendar date (YYYY-MM-DD) in the learner's timezone. */
export function localDateString(date: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Pure streak update (unit-tested). Dates are YYYY-MM-DD strings. */
export function nextStreak(lastActive: string | null, today: string, current: number, longest: number) {
  if (lastActive === today) return { current, longest: Math.max(longest, current) };
  const yesterday = new Date(today + "T00:00:00Z");
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const next = lastActive === yesterday.toISOString().slice(0, 10) ? current + 1 : 1;
  return { current: next, longest: Math.max(longest, next) };
}

/** Streak to display: it lapses if the learner missed yesterday. */
export function displayStreak(lastActive: string | null, today: string, current: number) {
  if (!lastActive) return 0;
  if (lastActive === today) return current;
  const y = new Date(today + "T00:00:00Z");
  y.setUTCDate(y.getUTCDate() - 1);
  return lastActive === y.toISOString().slice(0, 10) ? current : 0;
}

export function shouldAutoComplete(positionSec: number, durationSec: number, ended: boolean) {
  if (ended) return true;
  return durationSec > 0 && positionSec >= durationSec * AUTO_COMPLETE_RATIO;
}

async function recordLearningTime(userId: string, seconds: number) {
  if (seconds <= 0) return;
  const profile = await db.studentProfile.upsert({ where: { userId }, update: {}, create: { userId } });
  const now = new Date();
  const today = localDateString(now, profile.timezone);
  const last = profile.lastActiveDate ? profile.lastActiveDate.toISOString().slice(0, 10) : null;
  const streak = nextStreak(last, today, profile.currentStreak, profile.longestStreak);
  const day = new Date(today + "T00:00:00Z");
  await db.$transaction([
    db.learningDay.upsert({
      where: { userId_date: { userId, date: day } },
      update: { seconds: { increment: seconds } },
      create: { userId, date: day, seconds },
    }),
    db.studentProfile.update({
      where: { userId },
      data: {
        totalWatchSeconds: { increment: seconds },
        currentStreak: streak.current,
        longestStreak: streak.longest,
        lastActiveDate: day,
      },
    }),
  ]);
}

export async function recomputeEnrollmentProgress(userId: string, courseId: string, lastLessonId?: string) {
  const [total, done] = await Promise.all([
    db.lesson.count({ where: { courseId, status: "PUBLISHED" } }),
    db.lessonProgress.count({ where: { userId, courseId, completed: true, lesson: { status: "PUBLISHED" } } }),
  ]);
  const percent = total === 0 ? 0 : Math.min(100, Math.round((done / total) * 100));
  const enrollment = await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (!enrollment) return { percent, certificate: null };
  await db.enrollment.update({
    where: { id: enrollment.id },
    data: {
      progressPercent: percent,
      lastAccessedAt: new Date(),
      ...(lastLessonId ? { lastLessonId } : {}),
      completedAt: percent === 100 ? (enrollment.completedAt ?? new Date()) : null,
    },
  });
  const certificate = await issueCertificateIfEligible(userId, courseId, percent);
  return { percent, certificate };
}

export type HeartbeatInput = { positionSec: number; watchedDeltaSec: number; durationSec?: number; ended?: boolean };

/** Called by the player every ~15s and on pause/end. */
export async function recordHeartbeat(userId: string, lesson: { id: string; courseId: string; durationSec: number }, input: HeartbeatInput) {
  // Prefer the real media duration reported by the player (lesson metadata may be an estimate).
  const reported = Math.round(input.durationSec ?? 0);
  const duration = reported > 0 && reported < 12 * 3600 ? reported : lesson.durationSec;
  const position = Math.max(0, Math.min(Math.round(input.positionSec), duration || Number.MAX_SAFE_INTEGER));
  const delta = Math.max(0, Math.min(Math.round(input.watchedDeltaSec), MAX_HEARTBEAT_CREDIT));
  const existing = await db.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId: lesson.id } } });
  const complete = existing?.completed || shouldAutoComplete(position, duration, Boolean(input.ended));
  const newlyCompleted = complete && !existing?.completed;
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId: lesson.id } },
    update: {
      positionSec: input.ended ? 0 : position,
      watchedSec: { increment: delta },
      durationSec: duration,
      completed: complete,
      completedAt: newlyCompleted ? new Date() : undefined,
      lastWatchedAt: new Date(),
    },
    create: {
      userId,
      lessonId: lesson.id,
      courseId: lesson.courseId,
      positionSec: input.ended ? 0 : position,
      watchedSec: delta,
      durationSec: duration,
      completed: complete,
      completedAt: complete ? new Date() : null,
    },
  });
  await recordLearningTime(userId, delta);
  const result = await recomputeEnrollmentProgress(userId, lesson.courseId, lesson.id);
  return { completed: complete, newlyCompleted, ...result };
}

export async function setLessonCompletion(userId: string, lesson: { id: string; courseId: string }, completed: boolean) {
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId: lesson.id } },
    update: { completed, completedAt: completed ? new Date() : null, lastWatchedAt: new Date() },
    create: { userId, lessonId: lesson.id, courseId: lesson.courseId, completed, completedAt: completed ? new Date() : null },
  });
  return recomputeEnrollmentProgress(userId, lesson.courseId, lesson.id);
}
