import "server-only";
import type { OrderItemKind, User } from "@prisma/client";
import { db } from "@/lib/db";
import { env, paymentsOpen } from "@/lib/env";
import { paymentProvider } from "./index";
import { DevPaymentProvider } from "./dev";
import { computeTotals, evaluateCoupon, orderNumber } from "./pricing";
import type { CheckoutSession } from "./types";

export class CheckoutError extends Error {}

export type CheckoutItem = { kind: OrderItemKind; id: string };

/** Server-side price lookup — never trust a price sent by the browser. */
export async function resolveItem(item: CheckoutItem) {
  if (item.kind === "COURSE") {
    const c = await db.course.findFirst({ where: { id: item.id, status: "PUBLISHED" } });
    if (!c || c.accessType !== "PAID" || c.price <= 0) throw new CheckoutError("This course is not available for purchase.");
    return { kind: item.kind, title: c.title, price: c.price, currency: c.currency, courseId: c.id };
  }
  if (item.kind === "BUNDLE") {
    const b = await db.bundle.findFirst({ where: { id: item.id, isActive: true } });
    if (!b) throw new CheckoutError("This bundle is not available.");
    return { kind: item.kind, title: b.title, price: b.price, currency: b.currency, bundleId: b.id };
  }
  const p = await db.plan.findFirst({ where: { id: item.id, isActive: true } });
  if (!p) throw new CheckoutError("This plan is not available.");
  return { kind: item.kind, title: `${p.name} membership`, price: p.price, currency: p.currency, planId: p.id };
}

export async function quote(userId: string, item: CheckoutItem, couponCode?: string | null) {
  const resolved = await resolveItem(item);
  let discount = 0;
  let couponId: string | null = null;
  let couponError: string | null = null;
  if (couponCode) {
    const coupon = await db.coupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } });
    if (!coupon) couponError = "Coupon not found.";
    else {
      const userRedemptions = await db.couponRedemption.count({ where: { couponId: coupon.id, userId } });
      const check = evaluateCoupon(coupon, { subtotal: resolved.price, kind: item.kind, userRedemptions });
      if (check.ok) {
        discount = check.discount;
        couponId = coupon.id;
      } else couponError = check.reason;
    }
  }
  return { item: resolved, couponId, couponError, ...computeTotals(resolved.price, discount, env().GST_PERCENT) };
}

export async function startCheckout(user: User, item: CheckoutItem, couponCode?: string | null): Promise<CheckoutSession | { provider: "free"; orderId: string }> {
  const q = await quote(user.id, item, couponCode);
  if (couponCode && q.couponError) throw new CheckoutError(q.couponError);

  if (item.kind === "COURSE") {
    const owned = await db.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: item.id } } });
    if (owned && (!owned.expiresAt || owned.expiresAt > new Date())) throw new CheckoutError("You already have access to this course.");
  }

  if (q.total > 0 && !paymentsOpen()) throw new CheckoutError("Enrolment for paid courses opens soon. Please check back.");
  const order = await db.order.create({
    data: {
      number: orderNumber(),
      userId: user.id,
      currency: q.item.currency,
      subtotal: q.subtotal,
      discount: q.discount,
      tax: q.tax,
      total: q.total,
      couponId: q.couponId,
      provider: q.total === 0 ? "free" : env().PAYMENT_PROVIDER,
      items: {
        create: {
          kind: q.item.kind,
          title: q.item.title,
          unitPrice: q.item.price,
          courseId: "courseId" in q.item ? q.item.courseId : undefined,
          bundleId: "bundleId" in q.item ? q.item.bundleId : undefined,
          planId: "planId" in q.item ? q.item.planId : undefined,
        },
      },
    },
  });

  // 100% coupon: fulfil immediately, no payment provider involved.
  if (q.total === 0) {
    const { fulfilOrder } = await import("./fulfil");
    await fulfilOrder(order.id, { provider: "free", providerPaymentId: `free_${order.id}`, amount: 0, method: "coupon" });
    return { provider: "free", orderId: order.id };
  }

  const provider = paymentProvider();
  const po = await provider.createOrder({ orderId: order.id, orderNumber: order.number, amount: order.total, currency: order.currency });
  await db.order.update({ where: { id: order.id }, data: { providerOrderId: po.providerOrderId } });

  if (provider.id === "dev") {
    return { provider: "dev", orderId: order.id, redirectUrl: `/checkout/dev/${order.id}` };
  }
  return {
    provider: "razorpay",
    keyId: env().RAZORPAY_KEY_ID!,
    providerOrderId: po.providerOrderId,
    amount: order.total,
    currency: order.currency,
    orderId: order.id,
    name: "Gurukul",
    description: q.item.title,
    prefill: { name: user.name ?? undefined, email: user.email },
  };
}

export { DevPaymentProvider };
