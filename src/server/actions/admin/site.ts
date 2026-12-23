"use server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { setSetting } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { announcementEmail } from "@/lib/email/templates";
import { recomputeCourseRating } from "@/lib/course-stats";
import { type ActionResult, UserFacingError, zCheckbox, zInt, zOptional, zSlug } from "@/lib/actions";
import { absoluteUrl, slugify } from "@/lib/utils";
import { adminAction, fdObject } from "./_helpers";

const SITE = ["/"];
const href = z.string().trim().max(300).refine((v) => v.startsWith("/") || v.startsWith("https://"), "Links must start with / or https://");

// ---------- Site settings ----------
export async function saveGeneralSettings(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const d = z.object({
      siteName: z.string().trim().min(1).max(80),
      tagline: z.string().trim().max(200),
      contactEmail: z.union([z.literal(""), z.string().trim().email()]),
      contactPhone: z.string().trim().max(40),
      address: z.string().trim().max(200),
      youtube: z.union([z.string().url(), z.literal("")]),
      instagram: z.union([z.string().url(), z.literal("")]),
      facebook: z.union([z.string().url(), z.literal("")]),
    }).parse(fdObject(fd));
    const { youtube, instagram, facebook, ...rest } = d;
    await setSetting("site.general", { ...rest, socials: { youtube, instagram, facebook } });
    await ctx.audit("settings.update", "SiteSetting", "site.general");
    return { ok: true, message: "Settings saved." };
  }, SITE);
}

export async function saveHero(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const d = z.object({
      eyebrow: z.string().trim().max(160),
      headline: z.string().trim().min(3).max(160),
      subheadline: z.string().trim().max(400),
      primaryLabel: z.string().trim().min(1).max(40),
      primaryHref: href,
      secondaryLabel: z.string().trim().min(1).max(40),
      secondaryHref: href,
    }).parse(fdObject(fd));
    await setSetting("home.hero", { eyebrow: d.eyebrow, headline: d.headline, subheadline: d.subheadline, primaryCta: { label: d.primaryLabel, href: d.primaryHref }, secondaryCta: { label: d.secondaryLabel, href: d.secondaryHref } });
    await ctx.audit("settings.update", "SiteSetting", "home.hero");
    return { ok: true, message: "Hero saved." };
  }, SITE);
}

export async function saveStats(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const labels = fd.getAll("label").map(String);
    const values = fd.getAll("value").map(String);
    const rows = labels.map((label, i) => ({ label: label.trim().slice(0, 80), value: (values[i] ?? "").trim().slice(0, 20) })).filter((r) => r.label && r.value);
    if (rows.length > 6) throw new UserFacingError("Use at most 6 statistics.");
    await setSetting("home.stats", rows);
    await ctx.audit("settings.update", "SiteSetting", "home.stats");
    return { ok: true, message: "Statistics saved." };
  }, SITE);
}

export async function saveWhy(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const titles = fd.getAll("title").map(String);
    const bodies = fd.getAll("body").map(String);
    const icons = fd.getAll("icon").map(String);
    const rows = titles.map((t, i) => ({ icon: (icons[i] ?? "").slice(0, 40), title: t.trim().slice(0, 80), body: (bodies[i] ?? "").trim().slice(0, 400) })).filter((r) => r.title && r.body);
    await setSetting("home.why", rows);
    await ctx.audit("settings.update", "SiteSetting", "home.why");
    return { ok: true, message: "Saved." };
  }, SITE);
}

export async function saveAbout(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const d = z.object({ title: z.string().trim().min(2).max(120), body: z.string().trim().min(10).max(20000) }).parse(fdObject(fd));
    await setSetting("about.page", d);
    await ctx.audit("settings.update", "SiteSetting", "about.page");
    return { ok: true, message: "About page saved." };
  }, SITE);
}

// ---------- Announcements ----------
const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(3).max(10000),
  audience: z.enum(["EVERYONE", "STUDENTS", "SUBSCRIBERS", "COURSE"]),
  courseId: zOptional(40),
  sendEmail: zCheckbox,
});

function audienceWhere(audience: string, courseId: string | null): Prisma.UserWhereInput {
  const now = new Date();
  if (audience === "STUDENTS") return { isActive: true, role: "STUDENT" };
  if (audience === "SUBSCRIBERS") return { isActive: true, subscriptions: { some: { currentPeriodEnd: { gt: now }, status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] } } } };
  if (audience === "COURSE" && courseId) return { isActive: true, enrollments: { some: { courseId, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } } };
  return { isActive: true };
}

export async function createAnnouncement(_: ActionResult<unknown>, fd: FormData) {
  return adminAction("site:manage", async (ctx) => {
    const d = announcementSchema.parse(fdObject(fd));
    if (d.audience === "COURSE" && !d.courseId) throw new UserFacingError("Choose the course for this announcement.");
    const a = await db.announcement.create({ data: { ...d, courseId: d.audience === "COURSE" ? d.courseId : null, createdById: ctx.userId } });
    const where = audienceWhere(d.audience, a.courseId);
    let notified = 0;
    let emailed = 0;
    // Fan out in pages so very large audiences don't load into memory at once.
    for (let cursor: string | undefined; ; ) {
      const users = await db.user.findMany({ where, select: { id: true, email: true, name: true, profile: { select: { emailAnnouncements: true } } }, orderBy: { id: "asc" }, take: 500, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}) });
      if (!users.length) break;
      await db.notification.createMany({ data: users.map((u) => ({ userId: u.id, type: "announcement", title: a.title, body: a.body.slice(0, 300), link: "/dashboard" })) });
      notified += users.length;
      if (d.sendEmail) {
        const mail = announcementEmail(a.title, a.body, absoluteUrl("/dashboard"));
        for (const u of users.filter((u) => u.profile?.emailAnnouncements !== false)) if (await sendEmail({ to: u.email, ...mail })) emailed++;
      }
      cursor = users.at(-1)!.id;
    }
    await ctx.audit("announcement.create", "Announcement", a.id, { audience: d.audience, notified, emailed });
    return { ok: true, message: `Published to ${notified} member(s)${d.sendEmail ? `, ${emailed} email(s) sent` : ""}.` };
  }, SITE);
}

export async function setAnnouncementPublished(id: string, isPublished: boolean) {
  return adminAction("site:manage", async (ctx) => {
    await db.announcement.update({ where: { id }, data: { isPublished } });
    await ctx.audit(isPublished ? "announcement.publish" : "announcement.unpublish", "Announcement", id);
    return { ok: true, message: isPublished ? "Shown again." : "Hidden." };
  }, SITE);
}

// ---------- Testimonials ----------
const testimonialSchema = z.object({
  name: z.string().trim().min(2).max(80),
  location: zOptional(80),
  quote: z.string().trim().min(10).max(1000),
  avatarUrl: zOptional(500),
  rating: zInt(1, 5).default(5),
  courseId: zOptional(40),
  isPublished: zCheckbox,
  sortOrder: zInt(-100, 100).default(0),
});

export async function saveTestimonial(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("site:manage", async (ctx) => {
    const d = testimonialSchema.parse(fdObject(fd));
    const t = id ? await db.testimonial.update({ where: { id }, data: d }) : await db.testimonial.create({ data: d });
    await ctx.audit("testimonial.save", "Testimonial", t.id);
    return { ok: true, message: "Testimonial saved.", data: { redirect: "/admin/testimonials" } };
  }, SITE);
}

export async function deleteTestimonial(id: string) {
  return adminAction("site:manage", async (ctx) => {
    await db.testimonial.delete({ where: { id } });
    await ctx.audit("testimonial.delete", "Testimonial", id);
    return { ok: true, message: "Deleted." };
  }, SITE);
}

// ---------- FAQs ----------
const faqSchema = z.object({ question: z.string().trim().min(5).max(300), answer: z.string().trim().min(5).max(5000), group: z.string().trim().min(1).max(60).default("General"), sortOrder: zInt(-100, 1000).default(0), isPublished: zCheckbox });

export async function saveFaq(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("site:manage", async (ctx) => {
    const d = faqSchema.parse(fdObject(fd));
    const f = id ? await db.faq.update({ where: { id }, data: d }) : await db.faq.create({ data: d });
    await ctx.audit("faq.save", "Faq", f.id);
    return { ok: true, message: "FAQ saved.", data: { redirect: "/admin/faqs" } };
  }, SITE);
}

export async function deleteFaq(id: string) {
  return adminAction("site:manage", async (ctx) => {
    await db.faq.delete({ where: { id } });
    await ctx.audit("faq.delete", "Faq", id);
    return { ok: true, message: "Deleted." };
  }, SITE);
}

// ---------- Learning paths ----------
const pathSchema = z.object({ title: z.string().trim().min(2).max(120), slug: z.union([zSlug, z.literal("")]).optional(), description: zOptional(2000), icon: zOptional(40), sortOrder: zInt(-100, 100).default(0), isPublished: zCheckbox });

export async function savePath(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const d = pathSchema.parse(fdObject(fd));
    const checked = fd.getAll("courseIds").map(String).filter(Boolean);
    const pos = (id: string) => Number(fd.get(`order_${id}`)) || Number.MAX_SAFE_INTEGER;
    const ordered = checked.map((id, i) => ({ id, i })).sort((a, b) => pos(a.id) - pos(b.id) || a.i - b.i).map((x) => x.id);
    const slug = d.slug || slugify(d.title);
    if (await db.learningPath.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError("Slug already used.");
    const p = await db.$transaction(async (tx) => {
      const p = id ? await tx.learningPath.update({ where: { id }, data: { ...d, slug } }) : await tx.learningPath.create({ data: { ...d, slug } });
      await tx.learningPathCourse.deleteMany({ where: { pathId: p.id } });
      await tx.learningPathCourse.createMany({ data: ordered.map((courseId, i) => ({ pathId: p.id, courseId, sortOrder: i })) });
      return p;
    });
    await ctx.audit("path.save", "LearningPath", p.id, { courses: ordered.length });
    return { ok: true, message: "Learning path saved.", data: { redirect: "/admin/learning-paths" } };
  }, SITE);
}

export async function deletePath(id: string) {
  return adminAction("content:manage", async (ctx) => {
    await db.learningPath.delete({ where: { id } });
    await ctx.audit("path.delete", "LearningPath", id);
    return { ok: true, message: "Deleted." };
  }, SITE);
}

// ---------- Contact messages ----------
export async function setMessageRead(id: string, isRead: boolean) {
  return adminAction("site:manage", async () => {
    await db.contactMessage.update({ where: { id }, data: { isRead } });
    return { ok: true };
  });
}

export async function deleteMessage(id: string) {
  return adminAction("site:manage", async (ctx) => {
    await db.contactMessage.delete({ where: { id } });
    await ctx.audit("contact.delete", "ContactMessage", id);
    return { ok: true, message: "Deleted." };
  });
}

// ---------- Moderation ----------
export async function moderateReview(id: string, status: "PUBLISHED" | "HIDDEN") {
  return adminAction("content:manage", async (ctx) => {
    const r = await db.review.update({ where: { id }, data: { status } });
    await recomputeCourseRating(r.courseId);
    await ctx.audit(`review.${status.toLowerCase()}`, "Review", id);
    return { ok: true, message: status === "HIDDEN" ? "Review hidden." : "Review published." };
  }, SITE);
}

export async function moderateThread(id: string, patch: { status?: "PUBLISHED" | "HIDDEN"; isLocked?: boolean; isPinned?: boolean }) {
  return adminAction("content:manage", async (ctx) => {
    const d = z.object({ status: z.enum(["PUBLISHED", "HIDDEN"]).optional(), isLocked: z.boolean().optional(), isPinned: z.boolean().optional() }).parse(patch);
    await db.discussionThread.update({ where: { id }, data: d });
    await ctx.audit("thread.moderate", "DiscussionThread", id, d);
    return { ok: true, message: "Updated." };
  });
}

export async function moderatePost(id: string, status: "PUBLISHED" | "HIDDEN") {
  return adminAction("content:manage", async (ctx) => {
    await db.discussionPost.update({ where: { id }, data: { status } });
    await ctx.audit(`post.${status.toLowerCase()}`, "DiscussionPost", id);
    return { ok: true, message: "Updated." };
  });
}
