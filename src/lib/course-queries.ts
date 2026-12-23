import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export const getCourseBySlug = cache(async (slug: string) =>
  db.course.findUnique({
    where: { slug },
    include: {
      category: true,
      instructors: { orderBy: { sortOrder: "asc" }, include: { instructor: true } },
      modules: {
        orderBy: { sortOrder: "asc" },
        include: { lessons: { where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true, slug: true, durationSec: true, isPreview: true, type: true, _count: { select: { resources: true } } } } },
      },
      _count: { select: { resources: true } },
    },
  }),
);

export type CourseWithCurriculum = NonNullable<Awaited<ReturnType<typeof getCourseBySlug>>>;
