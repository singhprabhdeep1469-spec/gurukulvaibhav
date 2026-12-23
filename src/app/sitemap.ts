import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { VISIBLE } from "@/lib/upcoming";
import { absoluteUrl } from "@/lib/utils";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, categories, instructors, collections] = await Promise.all([
    db.course.findMany({ where: VISIBLE, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
    db.instructor.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.textCollection.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
  ]);
  const staticPages = ["/", "/courses", "/categories", "/instructors", "/pricing", "/library", "/about", "/contact", "/faq", "/privacy", "/terms", "/verify"];
  return [
    ...staticPages.map((p) => ({ url: absoluteUrl(p), changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.6 })),
    ...courses.map((c) => ({ url: absoluteUrl(`/courses/${c.slug}`), lastModified: c.updatedAt, priority: 0.9 })),
    ...categories.map((c) => ({ url: absoluteUrl(`/categories/${c.slug}`), lastModified: c.updatedAt, priority: 0.7 })),
    ...instructors.map((i) => ({ url: absoluteUrl(`/instructors/${i.slug}`), lastModified: i.updatedAt, priority: 0.5 })),
    ...collections.map((c) => ({ url: absoluteUrl(`/library/${c.slug}`), lastModified: c.updatedAt, priority: 0.7 })),
  ];
}
