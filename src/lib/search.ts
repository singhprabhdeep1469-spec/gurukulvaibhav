import "server-only";
import type { CourseAccess, CourseLevel, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { UPCOMING } from "@/lib/upcoming";

export type CatalogFilters = {
  q?: string;
  category?: string;
  level?: CourseLevel;
  price?: "free" | "paid" | "membership";
  duration?: "short" | "medium" | "long";
  instructor?: string;
  sort?: "popular" | "newest" | "rating" | "duration";
  page?: number;
};

export const PAGE_SIZE = 12;

export function normalizeQuery(q: string) {
  return q.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").slice(0, 100);
}

/** Builds a Prisma where-clause from catalog filters (pure, unit-tested). Published courses only, unless `base` says otherwise. */
export function buildCourseWhere(f: CatalogFilters, base: Prisma.CourseWhereInput = { status: "PUBLISHED" }): Prisma.CourseWhereInput {
  const and: Prisma.CourseWhereInput[] = [base];
  if (f.q) {
    // Every word must match (ILIKE served by the pg_trgm GIN index on searchText).
    const raw = f.q.trim().toLowerCase();
    for (const word of normalizeQuery(f.q).split(" ").filter(Boolean)) {
      and.push({ OR: [{ searchText: { contains: word } }, { searchText: { contains: raw } }] });
    }
  }
  if (f.category) and.push({ OR: [{ category: { slug: f.category } }, { category: { parent: { slug: f.category } } }] });
  if (f.level) and.push({ level: f.level });
  if (f.price) {
    const map: Record<string, CourseAccess> = { free: "FREE", paid: "PAID", membership: "SUBSCRIPTION" };
    and.push({ accessType: map[f.price] });
  }
  if (f.duration === "short") and.push({ totalDurationSec: { lt: 2 * 3600 } });
  if (f.duration === "medium") and.push({ totalDurationSec: { gte: 2 * 3600, lt: 10 * 3600 } });
  if (f.duration === "long") and.push({ totalDurationSec: { gte: 10 * 3600 } });
  if (f.instructor) and.push({ instructors: { some: { instructor: { slug: f.instructor } } } });
  return { AND: and };
}

export function courseOrderBy(sort: CatalogFilters["sort"]): Prisma.CourseOrderByWithRelationInput[] {
  switch (sort) {
    case "newest":
      return [{ publishedAt: "desc" }];
    case "rating":
      return [{ ratingAverage: "desc" }, { ratingCount: "desc" }];
    case "duration":
      return [{ totalDurationSec: "desc" }];
    default:
      return [{ isFeatured: "desc" }, { enrollmentCount: "desc" }, { sortOrder: "asc" }];
  }
}

export const courseCardInclude = {
  category: { select: { name: true, slug: true, accentColor: true } },
  instructors: { orderBy: { sortOrder: "asc" }, take: 2, include: { instructor: { select: { name: true, slug: true, photoUrl: true } } } },
} satisfies Prisma.CourseInclude;

export type CourseCardData = Prisma.CourseGetPayload<{ include: typeof courseCardInclude }>;

export async function searchCourses(f: CatalogFilters) {
  const where = buildCourseWhere(f);
  const page = Math.max(1, f.page ?? 1);
  const [items, total] = await Promise.all([
    db.course.findMany({ where, orderBy: courseOrderBy(f.sort), include: courseCardInclude, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.course.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/**
 * Announced courses that are not open yet, matching the same filters. Price and length are left out of the match:
 * neither is settled until a course opens, so a search for either finds open courses only.
 */
export async function searchUpcoming(f: CatalogFilters) {
  if (f.price || f.duration || f.instructor) return [];
  return db.course.findMany({
    where: buildCourseWhere({ q: f.q, category: f.category, level: f.level }, UPCOMING),
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    include: courseCardInclude,
  });
}

/** Sanskrit verses/mantras and lessons matching the query (for the global search page). */
export async function searchContent(q: string) {
  const norm = normalizeQuery(q);
  if (!norm) return { texts: [], lessons: [] };
  const raw = q.trim().toLowerCase();
  const [texts, lessons] = await Promise.all([
    db.sanskritText.findMany({
      where: { OR: [{ searchText: { contains: norm } }, { searchText: { contains: raw } }], collection: { isPublished: true } },
      take: 10,
      include: { collection: { select: { slug: true, title: true } }, section: { select: { id: true, title: true } } },
    }),
    db.lesson.findMany({
      where: { status: "PUBLISHED", course: { status: "PUBLISHED" }, title: { contains: q.trim(), mode: "insensitive" } },
      take: 10,
      include: { course: { select: { slug: true, title: true } } },
    }),
  ]);
  return { texts, lessons };
}
