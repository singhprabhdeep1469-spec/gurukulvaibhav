import "server-only";
import { db } from "@/lib/db";
import { displayStreak, localDateString } from "@/lib/progress";
import { courseCardInclude } from "@/lib/search";

export async function getDashboard(userId: string, timezone: string) {
  const since = new Date(Date.now() - 27 * 86400_000);
  const [enrollments, recent, days, profile, certificates, saved, bookmarks, notes, wishlist, announcements] = await Promise.all([
    db.enrollment.findMany({ where: { userId }, orderBy: [{ lastAccessedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], include: { course: { include: courseCardInclude } } }),
    db.lessonProgress.findMany({ where: { userId }, orderBy: { lastWatchedAt: "desc" }, take: 6, include: { lesson: { select: { id: true, title: true, durationSec: true } }, course: { select: { slug: true, title: true } } } }),
    db.learningDay.findMany({ where: { userId, date: { gte: new Date(since.toISOString().slice(0, 10)) } }, orderBy: { date: "asc" } }),
    db.studentProfile.findUnique({ where: { userId } }),
    db.certificate.count({ where: { userId, revokedAt: null } }),
    db.savedLesson.count({ where: { userId } }),
    db.bookmark.count({ where: { userId } }),
    db.note.count({ where: { userId } }),
    db.wishlistItem.findMany({ where: { userId }, include: { course: { include: courseCardInclude } }, take: 3 }),
    db.announcement.findMany({ where: { isPublished: true, OR: [{ audience: { in: ["EVERYONE", "STUDENTS"] } }, { courseId: { not: null }, course: { enrollments: { some: { userId } } } }] }, orderBy: { publishedAt: "desc" }, take: 3 }),
  ]);
  const enrolledIds = enrollments.map((e) => e.courseId);
  const categoryIds = [...new Set(enrollments.map((e) => e.course.categoryId))];
  const recommended = await db.course.findMany({
    where: { status: "PUBLISHED", id: { notIn: enrolledIds }, ...(categoryIds.length ? { OR: [{ categoryId: { in: categoryIds } }, { isFeatured: true }] } : { isFeatured: true }) },
    include: courseCardInclude,
    orderBy: [{ enrollmentCount: "desc" }, { sortOrder: "asc" }],
    take: 3,
  });
  const today = localDateString(new Date(), timezone);
  const streak = displayStreak(profile?.lastActiveDate?.toISOString().slice(0, 10) ?? null, today, profile?.currentStreak ?? 0);
  const todaySeconds = days.find((d) => d.date.toISOString().slice(0, 10) === today)?.seconds ?? 0;
  // 28-day heat strip
  const strip = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(today + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - (27 - i));
    const key = d.toISOString().slice(0, 10);
    return { date: key, seconds: days.find((x) => x.date.toISOString().slice(0, 10) === key)?.seconds ?? 0 };
  });
  return {
    enrollments,
    inProgress: enrollments.filter((e) => !e.completedAt),
    completedCount: enrollments.filter((e) => e.completedAt).length,
    recent,
    totalHours: (profile?.totalWatchSeconds ?? 0) / 3600,
    streak,
    longestStreak: profile?.longestStreak ?? 0,
    goalMinutes: profile?.dailyGoalMinutes ?? 15,
    todayMinutes: Math.round(todaySeconds / 60),
    strip,
    certificates,
    saved,
    bookmarks,
    notes,
    wishlist,
    recommended,
    announcements,
  };
}
