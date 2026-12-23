"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, UserFacingError, zOptional } from "@/lib/actions";
import { extendPeriod } from "@/lib/payments/pricing";
import { recomputeEnrollmentCount } from "@/lib/course-stats";
import { adminAction, fdObject } from "./_helpers";

export async function updateUserAccount(userId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("students:manage", async (ctx) => {
    const d = z.object({ name: z.string().trim().min(1).max(80), role: z.enum(["STUDENT", "INSTRUCTOR", "CONTENT_MANAGER", "ADMIN"]) }).parse(fdObject(fd));
    const u = await db.user.findUnique({ where: { id: userId } });
    if (!u) throw new UserFacingError("User not found.");
    if (userId === ctx.userId && d.role !== u.role) throw new UserFacingError("You cannot change your own role.");
    if (u.role === "ADMIN" && d.role !== "ADMIN" && (await db.user.count({ where: { role: "ADMIN", isActive: true } })) <= 1) throw new UserFacingError("There must be at least one active admin.");
    await db.user.update({ where: { id: userId }, data: { name: d.name, role: d.role, ...(d.role !== u.role ? { sessionVersion: { increment: 1 } } : {}) } });
    await ctx.audit("user.update", "User", userId, { role: { from: u.role, to: d.role } });
    return { ok: true, message: "Account updated." };
  });
}

export async function setUserActive(userId: string, isActive: boolean) {
  return adminAction("students:manage", async (ctx) => {
    if (userId === ctx.userId) throw new UserFacingError("You cannot suspend yourself.");
    // Bumping sessionVersion signs the user out everywhere within a minute.
    await db.user.update({ where: { id: userId }, data: { isActive, sessionVersion: { increment: 1 } } });
    await ctx.audit(isActive ? "user.reactivate" : "user.suspend", "User", userId);
    return { ok: true, message: isActive ? "Account reactivated." : "Account suspended and signed out." };
  });
}

export async function markEmailVerified(userId: string) {
  return adminAction("students:manage", async (ctx) => {
    await db.user.update({ where: { id: userId }, data: { emailVerified: new Date() } });
    await ctx.audit("user.verify_email", "User", userId);
    return { ok: true, message: "Email marked as verified." };
  });
}

export async function grantCourse(userId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("students:manage", async (ctx) => {
    const d = z.object({ courseId: z.string().min(1), expiresAt: zOptional(30) }).parse(fdObject(fd));
    const expiresAt = d.expiresAt ? new Date(d.expiresAt) : null;
    if (expiresAt && (isNaN(+expiresAt) || expiresAt < new Date())) throw new UserFacingError("Expiry must be a future date.");
    await db.enrollment.upsert({ where: { userId_courseId: { userId, courseId: d.courseId } }, update: { source: "ADMIN_GRANT", expiresAt }, create: { userId, courseId: d.courseId, source: "ADMIN_GRANT", expiresAt } });
    await recomputeEnrollmentCount(d.courseId);
    await db.notification.create({ data: { userId, type: "enrollment", title: "You have been given access to a course", body: "A course was added to your learning.", link: "/my-learning" } });
    await ctx.audit("enrollment.grant", "User", userId, { courseId: d.courseId, expiresAt });
    return { ok: true, message: "Access granted." };
  });
}

export async function revokeEnrollment(enrollmentId: string) {
  return adminAction("students:manage", async (ctx) => {
    const e = await db.enrollment.update({ where: { id: enrollmentId }, data: { expiresAt: new Date() } });
    await ctx.audit("enrollment.revoke", "User", e.userId, { courseId: e.courseId });
    return { ok: true, message: "Access revoked (progress is kept)." };
  });
}

export async function grantMembership(userId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("commerce:manage", async (ctx) => {
    const d = z.object({ planId: z.string().min(1), days: z.coerce.number().int().min(1).max(3650) }).parse(fdObject(fd));
    const now = new Date();
    const current = await db.subscription.findFirst({ where: { userId, currentPeriodEnd: { gt: now }, status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] } }, orderBy: { currentPeriodEnd: "desc" } });
    const base = current && current.currentPeriodEnd > now ? current.currentPeriodEnd : now;
    const end = new Date(base.getTime() + d.days * 86400_000);
    if (current) await db.subscription.update({ where: { id: current.id }, data: { planId: d.planId, currentPeriodEnd: end, status: "ACTIVE", cancelAtPeriodEnd: false } });
    else await db.subscription.create({ data: { userId, planId: d.planId, provider: "admin", status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: end } });
    await ctx.audit("subscription.grant", "User", userId, { planId: d.planId, days: d.days });
    return { ok: true, message: `Membership valid until ${end.toLocaleDateString("en-IN")}.` };
  }, ["/admin/subscriptions"]);
}

export async function extendSubscription(subscriptionId: string, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("commerce:manage", async (ctx) => {
    const { mode } = z.object({ mode: z.enum(["MONTH", "YEAR", "WEEK"]) }).parse(fdObject(fd));
    const s = await db.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    const end = mode === "WEEK" ? new Date(Math.max(s.currentPeriodEnd.getTime(), Date.now()) + 7 * 86400_000) : extendPeriod(s.currentPeriodEnd, mode, 1);
    await db.subscription.update({ where: { id: s.id }, data: { currentPeriodEnd: end, status: s.status === "EXPIRED" ? "ACTIVE" : s.status } });
    await ctx.audit("subscription.extend", "Subscription", s.id, { by: mode, until: end });
    return { ok: true, message: `Extended to ${end.toLocaleDateString("en-IN")}.` };
  }, ["/admin/subscriptions"]);
}

export async function endSubscription(subscriptionId: string, immediately: boolean) {
  return adminAction("commerce:manage", async (ctx) => {
    const now = new Date();
    const s = await db.subscription.update({
      where: { id: subscriptionId },
      data: immediately ? { status: "EXPIRED", currentPeriodEnd: now, canceledAt: now, cancelAtPeriodEnd: false } : { cancelAtPeriodEnd: true, canceledAt: now, status: "CANCELED" },
    });
    await ctx.audit(immediately ? "subscription.terminate" : "subscription.cancel", "Subscription", s.id);
    return { ok: true, message: immediately ? "Membership ended now." : "Membership will end at period end." };
  }, ["/admin/subscriptions"]);
}
