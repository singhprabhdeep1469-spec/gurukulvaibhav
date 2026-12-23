"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertUser, getCurrentUser } from "@/lib/auth/guards";
import { getCourseAccess, getLessonAccess, ensureEnrollment, getActiveSubscription } from "@/lib/access";
import { setLessonCompletion } from "@/lib/progress";
import { recomputeCourseRating } from "@/lib/course-stats";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { contactNotificationEmail } from "@/lib/email/templates";
import { getSetting } from "@/lib/settings";
import { type ActionResult, UserFacingError, toActionError, zEmail, zPassword } from "@/lib/actions";

export async function markNotificationsRead() {
  const user = await getCurrentUser();
  if (!user) return;
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
}

export async function toggleWishlist(courseId: string): Promise<ActionResult<{ wishlisted: boolean }>> {
  try {
    const user = await assertUser();
    const key = { userId_courseId: { userId: user.id, courseId } };
    const existing = await db.wishlistItem.findUnique({ where: key });
    if (existing) await db.wishlistItem.delete({ where: key });
    else await db.wishlistItem.create({ data: { userId: user.id, courseId } });
    revalidatePath("/dashboard");
    return { ok: true, data: { wishlisted: !existing } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function enrollFreeCourse(courseId: string): Promise<ActionResult<{ slug: string }>> {
  try {
    const user = await assertUser();
    const course = await db.course.findUnique({ where: { id: courseId } });
    if (!course) throw new UserFacingError("Course not found");
    const access = await getCourseAccess(user, course);
    if (!access.canWatch) throw new UserFacingError("This course requires a purchase or membership.");
    await ensureEnrollment(user.id, course.id, access.reason === "staff" ? "free" : access.reason);
    revalidatePath(`/courses/${course.slug}`);
    return { ok: true, data: { slug: course.slug } };
  } catch (e) {
    return toActionError(e);
  }
}

async function assertLessonAccess(lessonId: string) {
  const user = await assertUser();
  const res = await getLessonAccess(user, lessonId);
  if (!res.lesson || !res.canWatch) throw new UserFacingError("You do not have access to this lesson.");
  return { user, lesson: res.lesson };
}

export async function toggleSavedLesson(lessonId: string): Promise<ActionResult<{ saved: boolean }>> {
  try {
    const { user } = await assertLessonAccess(lessonId);
    const key = { userId_lessonId: { userId: user.id, lessonId } };
    const existing = await db.savedLesson.findUnique({ where: key });
    if (existing) await db.savedLesson.delete({ where: key });
    else await db.savedLesson.create({ data: { userId: user.id, lessonId } });
    return { ok: true, data: { saved: !existing } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setLessonCompleteAction(lessonId: string, completed: boolean): Promise<ActionResult<{ percent: number; certificate: boolean }>> {
  try {
    const { user, lesson } = await assertLessonAccess(lessonId);
    const res = await setLessonCompletion(user.id, lesson, completed);
    return { ok: true, data: { percent: res.percent, certificate: Boolean(res.certificate) } };
  } catch (e) {
    return toActionError(e);
  }
}

const bookmarkSchema = z.object({ lessonId: z.string().min(1), positionSec: z.coerce.number().int().min(0).max(24 * 3600), label: z.string().trim().max(120).optional() });

export async function addBookmark(input: z.input<typeof bookmarkSchema>): Promise<ActionResult<{ id: string }>> {
  try {
    const data = bookmarkSchema.parse(input);
    const { user } = await assertLessonAccess(data.lessonId);
    const count = await db.bookmark.count({ where: { userId: user.id, lessonId: data.lessonId } });
    if (count >= 100) throw new UserFacingError("Bookmark limit reached for this lesson.");
    const b = await db.bookmark.create({ data: { userId: user.id, lessonId: data.lessonId, positionSec: data.positionSec, label: data.label || null } });
    return { ok: true, data: { id: b.id } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteBookmark(id: string): Promise<ActionResult> {
  try {
    const user = await assertUser();
    await db.bookmark.deleteMany({ where: { id, userId: user.id } });
    revalidatePath("/bookmarks");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

const noteSchema = z.object({
  id: z.string().optional(),
  lessonId: z.string().min(1),
  positionSec: z.coerce.number().int().min(0).max(24 * 3600).nullable().optional(),
  content: z.string().trim().min(1, "Note cannot be empty").max(5000),
});

export async function saveNote(input: z.input<typeof noteSchema>): Promise<ActionResult<{ id: string }>> {
  try {
    const data = noteSchema.parse(input);
    const { user, lesson } = await assertLessonAccess(data.lessonId);
    if (data.id) {
      const res = await db.note.updateMany({ where: { id: data.id, userId: user.id }, data: { content: data.content } });
      if (res.count === 0) throw new UserFacingError("Note not found");
      revalidatePath("/notes");
      return { ok: true, data: { id: data.id } };
    }
    const note = await db.note.create({ data: { userId: user.id, lessonId: lesson.id, courseId: lesson.courseId, positionSec: data.positionSec ?? null, content: data.content } });
    revalidatePath("/notes");
    return { ok: true, data: { id: note.id } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteNote(id: string): Promise<ActionResult> {
  try {
    const user = await assertUser();
    await db.note.deleteMany({ where: { id, userId: user.id } });
    revalidatePath("/notes");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function toggleFavoriteText(textId: string): Promise<ActionResult<{ favorite: boolean }>> {
  try {
    const user = await assertUser();
    const key = { userId_textId: { userId: user.id, textId } };
    const existing = await db.favoriteText.findUnique({ where: key });
    if (existing) await db.favoriteText.delete({ where: key });
    else await db.favoriteText.create({ data: { userId: user.id, textId } });
    return { ok: true, data: { favorite: !existing } };
  } catch (e) {
    return toActionError(e);
  }
}

const reviewSchema = z.object({
  courseId: z.string().min(1),
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(120).optional(),
  content: z.string().trim().max(3000).optional(),
});

export async function submitReview(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const data = reviewSchema.parse(Object.fromEntries(fd));
    const enrollment = await db.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: data.courseId } } });
    if (!enrollment) throw new UserFacingError("Only enrolled students can review this course.");
    await enforceRateLimit(`review:${user.id}`, 10, 3600);
    await db.review.upsert({
      where: { userId_courseId: { userId: user.id, courseId: data.courseId } },
      update: { rating: data.rating, title: data.title || null, content: data.content || null },
      create: { userId: user.id, courseId: data.courseId, rating: data.rating, title: data.title || null, content: data.content || null },
    });
    await recomputeCourseRating(data.courseId);
    const course = await db.course.findUnique({ where: { id: data.courseId }, select: { slug: true } });
    if (course) revalidatePath(`/courses/${course.slug}`);
    return { ok: true, message: "Thank you for your review!" };
  } catch (e) {
    return toActionError(e);
  }
}

const threadSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().optional(),
  title: z.string().trim().min(4, "Add a short title").max(160),
  body: z.string().trim().min(5, "Please describe your question").max(5000),
});

async function assertCourseMember(userId: string, courseId: string) {
  const user = await assertUser();
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new UserFacingError("Course not found");
  const access = await getCourseAccess(user, course);
  if (!access.canWatch) throw new UserFacingError("Join this course to take part in discussions.");
  return course;
}

export async function createThread(_: ActionResult<{ id: string }>, fd: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await assertUser();
    const data = threadSchema.parse(Object.fromEntries(fd));
    await assertCourseMember(user.id, data.courseId);
    if (data.lessonId && !(await db.lesson.findFirst({ where: { id: data.lessonId, courseId: data.courseId }, select: { id: true } }))) {
      throw new UserFacingError("That lesson is not part of this course.");
    }
    await enforceRateLimit(`thread:${user.id}`, 10, 3600);
    const t = await db.discussionThread.create({ data: { courseId: data.courseId, lessonId: data.lessonId || null, userId: user.id, title: data.title, body: data.body } });
    revalidatePath("/courses");
    return { ok: true, message: "Your question has been posted.", data: { id: t.id } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function replyToThread(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const data = z.object({ threadId: z.string().min(1), body: z.string().trim().min(2, "Reply is too short").max(5000) }).parse(Object.fromEntries(fd));
    const thread = await db.discussionThread.findUnique({ where: { id: data.threadId } });
    if (!thread || thread.status !== "PUBLISHED") throw new UserFacingError("Discussion not found");
    if (thread.isLocked) throw new UserFacingError("This discussion is locked.");
    await assertCourseMember(user.id, thread.courseId);
    await enforceRateLimit(`reply:${user.id}`, 30, 3600);
    await db.discussionPost.create({ data: { threadId: thread.id, userId: user.id, body: data.body } });
    if (thread.userId !== user.id) {
      await db.notification.create({ data: { userId: thread.userId, type: "discussion", title: "New reply to your question", body: thread.title, link: `/discussions/${thread.id}` } });
    }
    revalidatePath(`/discussions/${thread.id}`);
    return { ok: true, message: "Reply posted." };
  } catch (e) {
    return toActionError(e);
  }
}

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(600).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  preferredLanguage: z.enum(["en", "hi", "sa", "ta", "te", "kn", "ml", "mr", "gu", "bn"]).default("en"),
  timezone: z.string().trim().max(60).refine((tz) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } }, "Unknown timezone"),
  dailyGoalMinutes: z.coerce.number().int().min(5).max(240),
  autoplayNext: z.string().optional(),
  emailAnnouncements: z.string().optional(),
});

export async function updateProfileAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const d = profileSchema.parse(Object.fromEntries(fd));
    await db.user.update({
      where: { id: user.id },
      data: {
        name: d.name,
        profile: {
          upsert: {
            create: { bio: d.bio || null, phone: d.phone || null, city: d.city || null, country: d.country || null, preferredLanguage: d.preferredLanguage, timezone: d.timezone, dailyGoalMinutes: d.dailyGoalMinutes, autoplayNext: d.autoplayNext === "on", emailAnnouncements: d.emailAnnouncements === "on" },
            update: { bio: d.bio || null, phone: d.phone || null, city: d.city || null, country: d.country || null, preferredLanguage: d.preferredLanguage, timezone: d.timezone, dailyGoalMinutes: d.dailyGoalMinutes, autoplayNext: d.autoplayNext === "on", emailAnnouncements: d.emailAnnouncements === "on" },
          },
        },
      },
    });
    revalidatePath("/account");
    return { ok: true, message: "Profile updated." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function changePasswordAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const d = z
      .object({ current: z.string().optional(), password: zPassword, confirm: z.string() })
      .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" })
      .parse(Object.fromEntries(fd));
    await enforceRateLimit(`pwchange:${user.id}`, 5, 900);
    if (user.passwordHash) {
      if (!d.current || !(await verifyPassword(d.current, user.passwordHash))) return { ok: false, error: "Current password is incorrect.", fieldErrors: { current: "Incorrect password" } };
    }
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(d.password) } });
    return { ok: true, message: user.passwordHash ? "Password changed." : "Password set. You can now also sign in with email." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setAvatarUrl(url: string | null): Promise<ActionResult> {
  try {
    const user = await assertUser();
    if (url && !url.startsWith("/api/files/public/avatars/") && !url.startsWith("https://")) throw new UserFacingError("Invalid image");
    await db.user.update({ where: { id: user.id }, data: { image: url } });
    revalidatePath("/account");
    return { ok: true, message: "Photo updated." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function startTrialAction(planId: string): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const plan = await db.plan.findFirst({ where: { id: planId, isActive: true } });
    if (!plan || plan.trialDays <= 0) throw new UserFacingError("This plan does not offer a free trial.");
    const everSubscribed = await db.subscription.count({ where: { userId: user.id } });
    if (everSubscribed > 0) throw new UserFacingError("Free trials are available to new members only.");
    const now = new Date();
    const end = new Date(now.getTime() + plan.trialDays * 86400_000);
    await db.subscription.create({ data: { userId: user.id, planId: plan.id, status: "TRIALING", provider: "trial", currentPeriodStart: now, currentPeriodEnd: end, trialEndsAt: end } });
    await db.notification.create({ data: { userId: user.id, type: "subscription", title: "Your free trial has started", body: `Enjoy full access until ${end.toLocaleDateString("en-IN")}.`, link: "/courses" } });
    revalidatePath("/account/billing");
    return { ok: true, message: `Your ${plan.trialDays}-day free trial is active.` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setSubscriptionCancel(cancel: boolean): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const sub = await getActiveSubscription(user.id);
    if (!sub) throw new UserFacingError("No active membership found.");
    await db.subscription.update({
      where: { id: sub.id },
      data: cancel ? { cancelAtPeriodEnd: true, canceledAt: new Date(), status: "CANCELED" } : { cancelAtPeriodEnd: false, canceledAt: null, status: sub.trialEndsAt && sub.trialEndsAt > new Date() ? "TRIALING" : "ACTIVE" },
    });
    revalidatePath("/account/billing");
    return { ok: true, message: cancel ? "Membership will not renew. Access continues until the end of the period." : "Membership reactivated." };
  } catch (e) {
    return toActionError(e);
  }
}

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: zEmail,
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10, "Please write a little more").max(5000),
  website: z.string().max(0, "Spam detected").optional(), // honeypot
});

export async function submitContactAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const ip = await clientIp();
    await enforceRateLimit(`contact:${ip}`, 5, 3600);
    const d = contactSchema.parse(Object.fromEntries(fd));
    await db.contactMessage.create({ data: { name: d.name, email: d.email, subject: d.subject || null, message: d.message } });
    const general = await getSetting("site.general");
    if (general.contactEmail) await sendEmail({ to: general.contactEmail, ...contactNotificationEmail(d.name, d.email, d.subject ?? "", d.message) });
    return { ok: true, message: "Thank you! We will get back to you soon." };
  } catch (e) {
    return toActionError(e);
  }
}
