import "server-only";
import type { Course, Enrollment, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/auth/permissions";

export type AccessReason = "staff" | "free" | "enrolled" | "subscription" | "none";
export type CourseAccess = { canWatch: boolean; reason: AccessReason; enrollment: Enrollment | null; hasActiveSubscription: boolean };

type UserLike = { id: string; role: Role } | null;

/** Active = paid/trial period not yet over (a cancelled subscription keeps access until period end). */
export async function getActiveSubscription(userId: string) {
  return db.subscription.findFirst({
    where: { userId, status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] }, currentPeriodEnd: { gt: new Date() } },
    include: { plan: true },
    orderBy: { currentPeriodEnd: "desc" },
  });
}

/** Pure decision function (unit-tested). */
export function decideCourseAccess(input: {
  role: Role | null;
  course: Pick<Course, "accessType" | "includedInSubscription" | "status">;
  enrollment: Pick<Enrollment, "expiresAt"> | null;
  hasActiveSubscription: boolean;
  now?: Date;
}): { canWatch: boolean; reason: AccessReason } {
  const now = input.now ?? new Date();
  if (input.role && can(input.role, "admin:access")) return { canWatch: true, reason: "staff" };
  if (input.course.status !== "PUBLISHED") return { canWatch: false, reason: "none" };
  if (!input.role) return { canWatch: false, reason: "none" };
  if (input.enrollment && (!input.enrollment.expiresAt || input.enrollment.expiresAt > now)) return { canWatch: true, reason: "enrolled" };
  if (input.course.accessType === "FREE") return { canWatch: true, reason: "free" };
  if (input.hasActiveSubscription && (input.course.accessType === "SUBSCRIPTION" || input.course.includedInSubscription)) {
    return { canWatch: true, reason: "subscription" };
  }
  return { canWatch: false, reason: "none" };
}

export async function getCourseAccess(user: UserLike, course: Course): Promise<CourseAccess> {
  if (!user) return { canWatch: false, reason: "none", enrollment: null, hasActiveSubscription: false };
  const [enrollment, sub] = await Promise.all([
    db.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }),
    getActiveSubscription(user.id),
  ]);
  const decision = decideCourseAccess({ role: user.role, course, enrollment, hasActiveSubscription: Boolean(sub) });
  return { ...decision, enrollment, hasActiveSubscription: Boolean(sub) };
}

/** Lesson-level check used by playback, resources and progress APIs. */
export async function getLessonAccess(user: UserLike, lessonId: string) {
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { course: true } });
  if (!lesson) return { lesson: null, canWatch: false as const, reason: "none" as AccessReason };
  const isStaff = Boolean(user && can(user.role, "admin:access"));
  if (!isStaff && (lesson.status !== "PUBLISHED" || lesson.course.status !== "PUBLISHED")) {
    return { lesson, canWatch: false as const, reason: "none" as AccessReason };
  }
  const access = await getCourseAccess(user, lesson.course);
  if (access.canWatch) return { lesson, canWatch: true as const, reason: access.reason };
  if (lesson.isPreview) return { lesson, canWatch: true as const, reason: "free" as AccessReason };
  return { lesson, canWatch: false as const, reason: access.reason };
}

/** Ensure a learner with access has an Enrollment row (free & subscription courses are auto-enrolled on first visit). */
export async function ensureEnrollment(userId: string, courseId: string, reason: AccessReason) {
  if (reason !== "free" && reason !== "subscription") return null;
  const existing = await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (existing) return existing;
  const created = await db.enrollment.create({
    data: { userId, courseId, source: reason === "free" ? "FREE" : "SUBSCRIPTION" },
  });
  await db.course.update({ where: { id: courseId }, data: { enrollmentCount: { increment: 1 } } });
  return created;
}
