import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { receiptEmail } from "@/lib/email/templates";
import { absoluteUrl, formatPrice } from "@/lib/utils";
import { addMonths, extendPeriod } from "./pricing";

type PaymentInfo = { provider: string; providerPaymentId: string; amount?: number; method?: string; raw?: unknown };

function invoiceNumber(orderNumber: string) {
  return `INV-${orderNumber}`;
}

/**
 * Idempotently marks an order as paid and grants access. Safe to call from both the checkout
 * callback and the webhook — whichever arrives first wins, the other becomes a no-op.
 */
export async function fulfilOrder(orderId: string, payment: PaymentInfo) {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, user: true } });
    if (!order) throw new Error("Order not found");
    if (payment.amount !== undefined && payment.provider !== "free" && payment.amount !== order.total) {
      throw new Error(`Amount mismatch for order ${order.number}`);
    }
    // Claim the order atomically. If it is no longer PENDING someone else already fulfilled it.
    const claimed = await tx.order.updateMany({ where: { id: orderId, status: { in: ["PENDING", "FAILED"] } }, data: { status: "PAID", paidAt: new Date() } });
    if (claimed.count === 0) return { order, alreadyProcessed: true };

    await tx.payment.upsert({
      where: { providerPaymentId: payment.providerPaymentId },
      update: { status: "CAPTURED", method: payment.method, orderId },
      create: {
        orderId,
        provider: payment.provider,
        providerPaymentId: payment.providerPaymentId,
        amount: order.total,
        currency: order.currency,
        status: "CAPTURED",
        method: payment.method,
        raw: (payment.raw ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    await tx.invoice.create({ data: { orderId, number: invoiceNumber(order.number), billingName: order.user.name ?? order.user.email, billingEmail: order.user.email } });

    if (order.couponId) {
      await tx.couponRedemption.create({ data: { couponId: order.couponId, userId: order.userId, orderId } });
      await tx.coupon.update({ where: { id: order.couponId }, data: { redeemedCount: { increment: 1 } } });
    }

    for (const item of order.items) {
      if (item.kind === "COURSE" && item.courseId) {
        await grantCourse(tx, order.userId, item.courseId, "PURCHASE");
      } else if (item.kind === "BUNDLE" && item.bundleId) {
        const courses = await tx.bundleCourse.findMany({ where: { bundleId: item.bundleId } });
        for (const bc of courses) await grantCourse(tx, order.userId, bc.courseId, "BUNDLE");
      } else if (item.kind === "PLAN" && item.planId) {
        const plan = await tx.plan.findUniqueOrThrow({ where: { id: item.planId } });
        const current = await tx.subscription.findFirst({
          where: { userId: order.userId, status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] }, currentPeriodEnd: { gt: new Date() } },
          orderBy: { currentPeriodEnd: "desc" },
        });
        if (current) {
          await tx.subscription.update({
            where: { id: current.id },
            data: {
              planId: plan.id,
              status: "ACTIVE",
              cancelAtPeriodEnd: false,
              canceledAt: null,
              currentPeriodEnd: extendPeriod(current.status === "TRIALING" ? new Date() : current.currentPeriodEnd, plan.interval, plan.intervalCount),
            },
          });
        } else {
          const now = new Date();
          await tx.subscription.create({
            data: { userId: order.userId, planId: plan.id, status: "ACTIVE", provider: payment.provider, currentPeriodStart: now, currentPeriodEnd: extendPeriod(null, plan.interval, plan.intervalCount, now) },
          });
        }
      }
    }
    await tx.notification.create({
      data: { userId: order.userId, type: "payment", title: "Payment successful", body: `Order ${order.number} is confirmed.`, link: `/account/billing` },
    });
    return { order, alreadyProcessed: false };
  });

  if (!result.alreadyProcessed) {
    const o = result.order;
    const mail = receiptEmail(o.user.name, o.number, formatPrice(o.total, o.currency), absoluteUrl(`/api/invoices/${o.id}`));
    await sendEmail({ to: o.user.email, ...mail });
  }
  return result;
}

async function grantCourse(tx: Prisma.TransactionClient, userId: string, courseId: string, source: "PURCHASE" | "BUNDLE") {
  const existing = await tx.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (existing) {
    await tx.enrollment.update({ where: { id: existing.id }, data: { source, expiresAt: null } });
  } else {
    await tx.enrollment.create({ data: { userId, courseId, source } });
    await tx.course.update({ where: { id: courseId }, data: { enrollmentCount: { increment: 1 } } });
  }
}

export async function markPaymentFailed(providerOrderId: string, providerPaymentId: string, reason?: string) {
  const order = await db.order.findUnique({ where: { providerOrderId } });
  if (!order || order.status !== "PENDING") return;
  await db.payment.upsert({
    where: { providerPaymentId },
    update: { status: "FAILED", errorReason: reason },
    create: { orderId: order.id, provider: order.provider, providerPaymentId, amount: order.total, status: "FAILED", errorReason: reason },
  });
  await db.order.update({ where: { id: order.id }, data: { status: "FAILED" } });
}

/**
 * Reverses what an order granted. Idempotent: a second refund event for the same payment is a no-op.
 * Courses/bundles lose purchased access; a membership is shortened by the period that was bought.
 */
export async function markRefunded(providerPaymentId: string) {
  const payment = await db.payment.findUnique({ where: { providerPaymentId }, include: { order: { include: { items: true } } } });
  if (!payment || payment.status === "REFUNDED") return;
  const { userId } = payment.order;
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
    await tx.order.update({ where: { id: payment.orderId }, data: { status: "REFUNDED" } });
    for (const item of payment.order.items) {
      if (item.kind === "COURSE" && item.courseId) {
        await tx.enrollment.updateMany({ where: { userId, courseId: item.courseId, source: "PURCHASE" }, data: { expiresAt: now } });
      } else if (item.kind === "BUNDLE" && item.bundleId) {
        const courses = await tx.bundleCourse.findMany({ where: { bundleId: item.bundleId }, select: { courseId: true } });
        await tx.enrollment.updateMany({ where: { userId, courseId: { in: courses.map((c) => c.courseId) }, source: "BUNDLE" }, data: { expiresAt: now } });
      } else if (item.kind === "PLAN" && item.planId) {
        const plan = await tx.plan.findUnique({ where: { id: item.planId } });
        const sub = await tx.subscription.findFirst({ where: { userId, currentPeriodEnd: { gt: now } }, orderBy: { currentPeriodEnd: "desc" } });
        if (plan && sub) {
          const months = plan.interval === "YEAR" ? 12 * plan.intervalCount : plan.intervalCount;
          const newEnd = addMonths(sub.currentPeriodEnd, -months);
          await tx.subscription.update({
            where: { id: sub.id },
            data: newEnd > now ? { currentPeriodEnd: newEnd } : { currentPeriodEnd: now, status: "EXPIRED", canceledAt: now },
          });
        }
      }
    }
    await tx.notification.create({ data: { userId, type: "payment", title: "Refund processed", body: `Order refunded. Access purchased with it has been removed.`, link: "/account/billing" } });
  });
}
