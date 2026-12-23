"use server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { recomputeCourseStats } from "@/lib/course-stats";
import { type ActionResult, UserFacingError, zCheckbox, zCsv, zInt, zLines, zOptional, zRupees, zSlug } from "@/lib/actions";
import { slugify } from "@/lib/utils";
import { adminAction, fdObject } from "./_helpers";

const SITE = ["/"];

const courseSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(160),
  slug: z.union([zSlug, z.literal("")]).optional(),
  titleSanskrit: zOptional(160),
  subtitle: zOptional(240),
  description: z.string().trim().min(10, "Add a description").max(20000),
  coverImage: zOptional(500),
  categoryId: z.string().min(1, "Choose a category"),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "ALL_LEVELS"]),
  language: z.string().trim().min(2).max(60),
  accessType: z.enum(["FREE", "PAID", "SUBSCRIPTION"]),
  includedInSubscription: zCheckbox,
  price: zRupees.default(0),
  compareAtPrice: z.union([zRupees, z.literal("").transform(() => null)]).optional().nullable(),
  objectives: zLines,
  prerequisites: zLines,
  tags: zCsv,
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  isFeatured: zCheckbox,
  isAnnounced: zCheckbox,
  sortOrder: zInt(-10000, 10000).default(0),
  certificateEnabled: zCheckbox,
  certificateMinProgress: zInt(1, 100).default(100),
  seoTitle: zOptional(160),
  seoDescription: zOptional(320),
  previewVideoId: zOptional(40),
});

export async function saveCourse(courseId: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const d = courseSchema.parse(fdObject(fd));
    const instructorIds = fd.getAll("instructorIds").map(String).filter(Boolean);
    if (d.accessType === "PAID" && d.price <= 0) throw new UserFacingError("A paid course needs a price above ₹0.");
    const slug = d.slug || slugify(d.title);
    const clash = await db.course.findFirst({ where: { slug, NOT: courseId ? { id: courseId } : undefined }, select: { id: true } });
    if (clash) throw new UserFacingError(`The URL slug "${slug}" is already used by another course.`);
    const existing = courseId ? await db.course.findUnique({ where: { id: courseId } }) : null;
    if (courseId && !existing) throw new UserFacingError("Course not found.");
    const data = {
      ...d,
      slug,
      price: d.accessType === "PAID" ? d.price : 0,
      compareAtPrice: d.accessType === "PAID" ? (d.compareAtPrice ?? null) : null,
      publishedAt: d.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : existing?.publishedAt ?? null,
    };
    const course = await db.$transaction(async (tx) => {
      const c = courseId ? await tx.course.update({ where: { id: courseId }, data }) : await tx.course.create({ data });
      await tx.courseInstructor.deleteMany({ where: { courseId: c.id, instructorId: { notIn: instructorIds } } });
      for (const [i, instructorId] of instructorIds.entries()) {
        await tx.courseInstructor.upsert({ where: { courseId_instructorId: { courseId: c.id, instructorId } }, update: { sortOrder: i }, create: { courseId: c.id, instructorId, sortOrder: i } });
      }
      return c;
    });
    await recomputeCourseStats(course.id);
    await ctx.audit(courseId ? "course.update" : "course.create", "Course", course.id, { title: course.title, status: course.status });
    return { ok: true, message: courseId ? "Course saved." : "Course created.", data: courseId ? undefined : { redirect: `/admin/courses/${course.id}` } };
  }, SITE);
}

export async function deleteCourse(courseId: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const c = await db.course.findUnique({ where: { id: courseId }, include: { _count: { select: { enrollments: true, orderItems: true } } } });
    if (!c) throw new UserFacingError("Course not found.");
    if (c._count.enrollments || c._count.orderItems) {
      await db.course.update({ where: { id: courseId }, data: { status: "ARCHIVED" } });
      await ctx.audit("course.archive", "Course", courseId);
      return { ok: true, message: "This course has students or orders, so it was archived instead of deleted." };
    }
    await db.course.delete({ where: { id: courseId } });
    await ctx.audit("course.delete", "Course", courseId, { title: c.title });
    return { ok: true, message: "Course deleted.", data: { redirect: "/admin/courses" } };
  }, SITE);
}

export async function duplicateCourse(courseId: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const c = await db.course.findUnique({ where: { id: courseId }, include: { modules: { include: { lessons: true } }, instructors: true } });
    if (!c) throw new UserFacingError("Course not found.");
    let slug = `${c.slug}-copy`;
    for (let i = 2; await db.course.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${c.slug}-copy-${i}`;
    const copy = await db.$transaction(async (tx) => {
      const { id: _id, modules, instructors, createdAt: _c, updatedAt: _u, publishedAt: _p, ...rest } = c;
      const n = await tx.course.create({ data: { ...rest, slug, title: `${c.title} (copy)`, status: "DRAFT", isAnnounced: false, enrollmentCount: 0, ratingAverage: 0, ratingCount: 0 } });
      for (const ci of instructors) await tx.courseInstructor.create({ data: { courseId: n.id, instructorId: ci.instructorId, role: ci.role, sortOrder: ci.sortOrder } });
      for (const m of modules) {
        const nm = await tx.courseModule.create({ data: { courseId: n.id, title: m.title, description: m.description, sortOrder: m.sortOrder } });
        for (const l of m.lessons) {
          const { id: _lid, courseId: _cid, moduleId: _mid, createdAt: _lc, updatedAt: _lu, ...lr } = l;
          await tx.lesson.create({ data: { ...lr, courseId: n.id, moduleId: nm.id } });
        }
      }
      return n;
    });
    await ctx.audit("course.duplicate", "Course", copy.id, { from: courseId });
    return { ok: true, message: "Draft copy created.", data: { redirect: `/admin/courses/${copy.id}` } };
  }, SITE);
}

// ---------- Modules ----------
const moduleSchema = z.object({ title: z.string().trim().min(2, "Module title is required").max(160), description: zOptional(2000) });

export async function saveModule(courseId: string, moduleId: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = moduleSchema.parse(fdObject(fd));
    if (moduleId) {
      await db.courseModule.update({ where: { id: moduleId, courseId }, data: d });
    } else {
      const last = await db.courseModule.aggregate({ where: { courseId }, _max: { sortOrder: true } });
      const m = await db.courseModule.create({ data: { ...d, courseId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
      moduleId = m.id;
    }
    await recomputeCourseStats(courseId);
    await ctx.audit("module.save", "CourseModule", moduleId, { courseId });
    return { ok: true, message: "Module saved." };
  }, SITE);
}

export async function deleteModule(moduleId: string) {
  return adminAction("content:manage", async (ctx) => {
    const m = await db.courseModule.findUnique({ where: { id: moduleId }, include: { _count: { select: { lessons: true } } } });
    if (!m) throw new UserFacingError("Module not found.");
    if (m._count.lessons) throw new UserFacingError("Move or delete this module's lessons first.");
    await db.courseModule.delete({ where: { id: moduleId } });
    await ctx.audit("module.delete", "CourseModule", moduleId);
    return { ok: true, message: "Module deleted." };
  }, SITE);
}

/** Swap sort order with the neighbour; normalises orders to 1..n first so gaps/duplicates never break moves. */
async function reorder<T extends { id: string }>(items: T[], id: string, dir: "up" | "down", update: (id: string, sortOrder: number) => Prisma.PrismaPromise<unknown>) {
  const idx = items.findIndex((i) => i.id === id);
  const target = dir === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || target < 0 || target >= items.length) return;
  const ordered = [...items];
  [ordered[idx], ordered[target]] = [ordered[target]!, ordered[idx]!];
  await db.$transaction(ordered.map((it, i) => update(it.id, i + 1)));
}

export async function moveModule(moduleId: string, dir: "up" | "down") {
  return adminAction("content:manage", async () => {
    const m = await db.courseModule.findUniqueOrThrow({ where: { id: moduleId } });
    const all = await db.courseModule.findMany({ where: { courseId: m.courseId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
    await reorder(all, moduleId, dir, (id, sortOrder) => db.courseModule.update({ where: { id }, data: { sortOrder } }));
    return { ok: true };
  }, SITE);
}

// ---------- Lessons ----------
const lessonSchema = z.object({
  title: z.string().trim().min(2, "Lesson title is required").max(200),
  slug: z.union([zSlug, z.literal("")]).optional(),
  moduleId: z.string().min(1),
  description: zOptional(20000),
  type: z.enum(["VIDEO", "AUDIO", "READING"]),
  durationMin: z.coerce.number().min(0).max(1000).optional(),
  isPreview: zCheckbox,
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  videoAssetId: zOptional(40),
  textSectionId: zOptional(40),
  pronunciationNotes: zOptional(10000),
});

export async function saveLesson(courseId: string, lessonId: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const { durationMin, ...d } = lessonSchema.parse(fdObject(fd));
    const mod = await db.courseModule.findFirst({ where: { id: d.moduleId, courseId } });
    if (!mod) throw new UserFacingError("Choose a module from this course.");
    const slug = d.slug || slugify(d.title);
    const clash = await db.lesson.findFirst({ where: { courseId, slug, NOT: lessonId ? { id: lessonId } : undefined }, select: { id: true } });
    if (clash) throw new UserFacingError(`Another lesson in this course already uses the slug "${slug}".`);
    let durationSec = durationMin !== undefined ? Math.round(durationMin * 60) : undefined;
    if (d.videoAssetId) {
      const asset = await db.videoAsset.findUnique({ where: { id: d.videoAssetId } });
      if (!asset) throw new UserFacingError("Selected video not found.");
      if (asset.durationSec > 0) durationSec = asset.durationSec; // the real duration wins
    }
    const data = { ...d, slug, ...(durationSec !== undefined ? { durationSec } : {}) };
    let id = lessonId;
    if (lessonId) {
      await db.lesson.update({ where: { id: lessonId, courseId }, data });
    } else {
      const last = await db.lesson.aggregate({ where: { moduleId: d.moduleId }, _max: { sortOrder: true } });
      id = (await db.lesson.create({ data: { ...data, courseId, sortOrder: (last._max.sortOrder ?? 0) + 1 } })).id;
    }
    await recomputeCourseStats(courseId);
    await ctx.audit(lessonId ? "lesson.update" : "lesson.create", "Lesson", id, { courseId, title: d.title });
    return { ok: true, message: "Lesson saved.", data: lessonId ? undefined : { redirect: `/admin/courses/${courseId}/lessons/${id}` } };
  }, SITE);
}

export async function deleteLesson(lessonId: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const l = await db.lesson.findUnique({ where: { id: lessonId } });
    if (!l) throw new UserFacingError("Lesson not found.");
    await db.lesson.delete({ where: { id: lessonId } });
    await recomputeCourseStats(l.courseId);
    await ctx.audit("lesson.delete", "Lesson", lessonId, { title: l.title, courseId: l.courseId });
    return { ok: true, message: "Lesson deleted.", data: { redirect: `/admin/courses/${l.courseId}` } };
  }, SITE);
}

export async function moveLesson(lessonId: string, dir: "up" | "down") {
  return adminAction("content:manage", async () => {
    const l = await db.lesson.findUniqueOrThrow({ where: { id: lessonId } });
    const all = await db.lesson.findMany({ where: { moduleId: l.moduleId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
    await reorder(all, lessonId, dir, (id, sortOrder) => db.lesson.update({ where: { id }, data: { sortOrder } }));
    return { ok: true };
  }, SITE);
}

export async function setLessonStatus(lessonId: string, status: "DRAFT" | "PUBLISHED") {
  return adminAction("content:manage", async (ctx) => {
    const l = await db.lesson.update({ where: { id: lessonId }, data: { status } });
    await recomputeCourseStats(l.courseId);
    await ctx.audit("lesson.status", "Lesson", lessonId, { status });
    return { ok: true, message: status === "PUBLISHED" ? "Lesson published." : "Lesson moved to draft." };
  }, SITE);
}

// ---------- Resources ----------
const resourceSchema = z.object({
  title: z.string().trim().min(2, "Give the resource a title").max(200),
  type: z.enum(["PDF", "AUDIO", "IMAGE", "DOCUMENT", "LINK"]),
  storageKey: zOptional(500),
  url: z.union([z.string().trim().url("Enter a valid URL").max(1000), z.literal("")]).optional(),
  mimeType: zOptional(120),
  sizeBytes: z.coerce.number().int().min(0).optional(),
  isDownloadable: zCheckbox,
});

export async function addResource(courseId: string, lessonId: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = resourceSchema.parse(fdObject(fd));
    if (!d.storageKey && !d.url) throw new UserFacingError("Upload a file or enter a link.");
    if (d.storageKey && !d.storageKey.startsWith("resources/")) throw new UserFacingError("Invalid file reference.");
    const last = await db.lessonResource.aggregate({ where: { courseId, lessonId }, _max: { sortOrder: true } });
    const r = await db.lessonResource.create({ data: { ...d, url: d.url || null, courseId, lessonId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await ctx.audit("resource.create", "LessonResource", r.id, { courseId, lessonId });
    return { ok: true, message: "Resource added." };
  });
}

export async function deleteResource(resourceId: string) {
  return adminAction("content:manage", async (ctx) => {
    await db.lessonResource.delete({ where: { id: resourceId } });
    await ctx.audit("resource.delete", "LessonResource", resourceId);
    return { ok: true, message: "Resource removed." };
  });
}
