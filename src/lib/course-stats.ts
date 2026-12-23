import "server-only";
import { db } from "@/lib/db";
import { normalizeForSearch } from "@/lib/search-text";

export { normalizeForSearch };

/** Recompute denormalised counters + search text after content changes. */
export async function recomputeCourseStats(courseId: string) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    include: {
      category: { select: { name: true } },
      instructors: { include: { instructor: { select: { name: true } } } },
      modules: { select: { title: true } },
      lessons: { where: { status: "PUBLISHED" }, select: { title: true, durationSec: true } },
    },
  });
  if (!course) return;
  const searchText = normalizeForSearch(
    course.title,
    course.titleSanskrit,
    course.subtitle,
    course.tags.join(" "),
    course.category.name,
    course.level,
    course.language,
    course.instructors.map((i) => i.instructor.name).join(" "),
    course.modules.map((m) => m.title).join(" "),
    course.lessons.map((l) => l.title).join(" "),
  );
  await db.course.update({
    where: { id: courseId },
    data: {
      lessonCount: course.lessons.length,
      totalDurationSec: course.lessons.reduce((s, l) => s + l.durationSec, 0),
      searchText,
    },
  });
}

export async function recomputeCourseRating(courseId: string) {
  const agg = await db.review.aggregate({ where: { courseId, status: "PUBLISHED" }, _avg: { rating: true }, _count: true });
  await db.course.update({
    where: { id: courseId },
    data: { ratingAverage: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count },
  });
}

export async function recomputeEnrollmentCount(courseId: string) {
  const n = await db.enrollment.count({ where: { courseId } });
  await db.course.update({ where: { id: courseId }, data: { enrollmentCount: n } });
}
