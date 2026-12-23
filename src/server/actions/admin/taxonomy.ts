"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, UserFacingError, zCheckbox, zCsv, zInt, zOptional, zSlug } from "@/lib/actions";
import { slugify } from "@/lib/utils";
import { recomputeCourseStats } from "@/lib/course-stats";
import { adminAction, fdObject } from "./_helpers";

const SITE = ["/"];

const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  slug: z.union([zSlug, z.literal("")]).optional(),
  nameSanskrit: zOptional(100),
  description: zOptional(2000),
  icon: zOptional(40),
  coverImage: zOptional(500),
  accentColor: z.union([z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #b45309"), z.literal("")]).optional().transform((v) => v || null),
  parentId: zOptional(40),
  sortOrder: zInt(-1000, 1000).default(0),
  isPublished: zCheckbox,
});

export async function saveCategory(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const d = categorySchema.parse(fdObject(fd));
    const slug = d.slug || slugify(d.name);
    if (await db.category.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError(`Slug "${slug}" is already in use.`);
    if (id && d.parentId === id) throw new UserFacingError("A category cannot be its own parent.");
    const c = id ? await db.category.update({ where: { id }, data: { ...d, slug } }) : await db.category.create({ data: { ...d, slug } });
    if (id) {
      const courses = await db.course.findMany({ where: { categoryId: id }, select: { id: true } });
      for (const co of courses) await recomputeCourseStats(co.id);
    }
    await ctx.audit(id ? "category.update" : "category.create", "Category", c.id, { name: c.name });
    return { ok: true, message: "Category saved.", data: { redirect: "/admin/categories" } };
  }, SITE);
}

export async function deleteCategory(id: string) {
  return adminAction("content:manage", async (ctx) => {
    const n = await db.course.count({ where: { categoryId: id } });
    if (n) throw new UserFacingError(`Move this category's ${n} course(s) to another category first.`);
    await db.category.delete({ where: { id } });
    await ctx.audit("category.delete", "Category", id);
    return { ok: true, message: "Category deleted." };
  }, SITE);
}

const instructorSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  slug: z.union([zSlug, z.literal("")]).optional(),
  title: zOptional(160),
  bio: zOptional(10000),
  photoUrl: zOptional(500),
  lineage: zOptional(1000),
  specialties: zCsv,
  languages: zCsv,
  isFeatured: zCheckbox,
  isActive: zCheckbox,
  sortOrder: zInt(-1000, 1000).default(0),
  userEmail: z.union([z.string().trim().toLowerCase().email(), z.literal("")]).optional(),
});

export async function saveInstructor(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("instructors:manage", async (ctx) => {
    const { userEmail, ...d } = instructorSchema.parse(fdObject(fd));
    const slug = d.slug || slugify(d.name);
    if (await db.instructor.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError(`Slug "${slug}" is already in use.`);
    let userId: string | null = null;
    if (userEmail) {
      const u = await db.user.findUnique({ where: { email: userEmail } });
      if (!u) throw new UserFacingError("No account exists with that email. Ask the teacher to register first.");
      userId = u.id;
      if (u.role === "STUDENT") await db.user.update({ where: { id: u.id }, data: { role: "INSTRUCTOR", sessionVersion: { increment: 1 } } });
    }
    const data = { ...d, slug, userId };
    const i = id ? await db.instructor.update({ where: { id }, data }) : await db.instructor.create({ data });
    const courses = await db.courseInstructor.findMany({ where: { instructorId: i.id }, select: { courseId: true } });
    for (const c of courses) await recomputeCourseStats(c.courseId);
    await ctx.audit(id ? "instructor.update" : "instructor.create", "Instructor", i.id, { name: i.name, linkedUser: userEmail || null });
    return { ok: true, message: "Instructor saved.", data: { redirect: "/admin/instructors" } };
  }, SITE);
}

export async function deleteInstructor(id: string) {
  return adminAction("instructors:manage", async (ctx) => {
    const n = await db.courseInstructor.count({ where: { instructorId: id } });
    if (n) {
      await db.instructor.update({ where: { id }, data: { isActive: false } });
      await ctx.audit("instructor.deactivate", "Instructor", id);
      return { ok: true, message: "Instructor teaches courses, so the profile was hidden instead of deleted." };
    }
    await db.instructor.delete({ where: { id } });
    await ctx.audit("instructor.delete", "Instructor", id);
    return { ok: true, message: "Instructor deleted." };
  }, SITE);
}
