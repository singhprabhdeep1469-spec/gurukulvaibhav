"use server";
import { db } from "@/lib/db";
import { recomputeCourseStats } from "@/lib/course-stats";
import { type ActionResult } from "@/lib/actions";
import { parseLessonsCsv, type ImportRow, type RowError } from "@/lib/import/lessons-csv";
import { adminAction } from "./_helpers";

export type ImportReport = {
  committed: boolean;
  totalRows: number;
  errors: RowError[];
  summary: { coursesCreated: number; modulesCreated: number; lessonsCreated: number; lessonsUpdated: number; videosCreated: number };
};

const PROVIDER = { external: "EXTERNAL", mux: "MUX", cloudflare: "CLOUDFLARE", s3: "S3" } as const;

/**
 * Bulk import of course structure + lesson/video metadata from CSV. Always validates the whole
 * file first; with mode=commit it writes only when there are no errors (all-or-nothing).
 */
export async function importLessonsCsv(_: ActionResult<ImportReport>, fd: FormData) {
  return adminAction<ImportReport>("content:manage", async (ctx) => {
    const text = String(fd.get("csv") ?? "");
    const commit = fd.get("mode") === "commit";
    const { rows, errors } = parseLessonsCsv(text);
    const summary = { coursesCreated: 0, modulesCreated: 0, lessonsCreated: 0, lessonsUpdated: 0, videosCreated: 0 };

    // Cross-check against the database.
    const courseSlugs = [...new Set(rows.map((r) => r.courseSlug))];
    const courses = await db.course.findMany({ where: { slug: { in: courseSlugs } }, select: { id: true, slug: true } });
    const categories = await db.category.findMany({ select: { id: true, slug: true } });
    const courseBySlug = new Map(courses.map((c) => [c.slug, c.id]));
    const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));
    const newCourses = new Map<string, ImportRow & { line: number }>();
    for (const r of rows) {
      if (courseBySlug.has(r.courseSlug) || newCourses.has(r.courseSlug)) continue;
      if (!r.courseTitle || !r.categorySlug) errors.push({ line: r.line, message: `Course "${r.courseSlug}" does not exist — add course_title and category_slug to create it` });
      else if (!catBySlug.has(r.categorySlug)) errors.push({ line: r.line, message: `Unknown category_slug "${r.categorySlug}"` });
      else newCourses.set(r.courseSlug, r);
    }
    errors.sort((a, b) => a.line - b.line);
    if (!commit || errors.length) {
      return { ok: true, message: errors.length ? `${errors.length} problem(s) found — nothing was imported.` : `Validation passed: ${rows.length} rows ready to import.`, data: { committed: false, totalRows: rows.length, errors, summary } };
    }

    const touched = new Set<string>();
    await db.$transaction(
      async (tx) => {
        for (const [slug, r] of newCourses) {
          const c = await tx.course.create({ data: { slug, title: r.courseTitle, description: `${r.courseTitle} — description to be written.`, categoryId: catBySlug.get(r.categorySlug)!, status: "DRAFT" } });
          courseBySlug.set(slug, c.id);
          summary.coursesCreated++;
        }
        const moduleCache = new Map<string, string>();
        const orderCounters = new Map<string, number>();
        for (const r of rows) {
          const courseId = courseBySlug.get(r.courseSlug)!;
          touched.add(courseId);
          const mKey = `${courseId}::${r.moduleTitle.toLowerCase()}`;
          let moduleId = moduleCache.get(mKey);
          if (!moduleId) {
            const existing = await tx.courseModule.findFirst({ where: { courseId, title: { equals: r.moduleTitle, mode: "insensitive" } } });
            if (existing) moduleId = existing.id;
            else {
              const max = await tx.courseModule.aggregate({ where: { courseId }, _max: { sortOrder: true } });
              moduleId = (await tx.courseModule.create({ data: { courseId, title: r.moduleTitle, sortOrder: (max._max.sortOrder ?? 0) + 1 } })).id;
              summary.modulesCreated++;
            }
            moduleCache.set(mKey, moduleId);
          }
          let videoAssetId: string | null | undefined;
          if (r.videoProvider && r.videoRef) {
            const provider = PROVIDER[r.videoProvider];
            const where = provider === "EXTERNAL" ? { provider, sourceUrl: r.videoRef } : { provider, providerAssetId: r.videoRef };
            const found = await tx.videoAsset.findFirst({ where });
            if (found) videoAssetId = found.id;
            else {
              videoAssetId = (
                await tx.videoAsset.create({
                  data: {
                    title: r.lessonTitle,
                    provider,
                    ...(provider === "EXTERNAL" ? { sourceUrl: r.videoRef, requireSignedUrls: false } : { providerAssetId: r.videoRef }),
                    // Mux/Cloudflare ids are checked by "Refresh status" or the provider webhook.
                    status: provider === "EXTERNAL" || provider === "S3" ? "READY" : "PROCESSING",
                    durationSec: r.durationSec ?? 0,
                    createdById: ctx.userId,
                  },
                })
              ).id;
              summary.videosCreated++;
            }
          }
          const nextOrder = (orderCounters.get(moduleId) ?? (await tx.lesson.aggregate({ where: { moduleId }, _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1;
          const sortOrder = r.lessonOrder ?? nextOrder;
          orderCounters.set(moduleId, Math.max(sortOrder, nextOrder));
          const data = {
            title: r.lessonTitle,
            moduleId,
            description: r.description,
            isPreview: r.isPreview,
            status: r.status,
            sortOrder,
            ...(r.durationSec !== null ? { durationSec: r.durationSec } : {}),
            ...(videoAssetId ? { videoAssetId, type: "VIDEO" as const } : {}),
          };
          const existing = await tx.lesson.findUnique({ where: { courseId_slug: { courseId, slug: r.lessonSlug } }, select: { id: true } });
          if (existing) {
            await tx.lesson.update({ where: { id: existing.id }, data });
            summary.lessonsUpdated++;
          } else {
            await tx.lesson.create({ data: { ...data, courseId, slug: r.lessonSlug } });
            summary.lessonsCreated++;
          }
        }
      },
      { timeout: 120_000, maxWait: 10_000 },
    );
    for (const id of touched) await recomputeCourseStats(id);
    await ctx.audit("import.lessons_csv", "Course", null, { rows: rows.length, ...summary });
    return { ok: true, message: `Imported ${rows.length} rows.`, data: { committed: true, totalRows: rows.length, errors: [], summary } };
  }, ["/"]);
}
