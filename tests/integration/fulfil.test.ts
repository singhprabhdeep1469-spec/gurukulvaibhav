import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { fulfilOrder, markPaymentFailed, markRefunded } from "@/lib/payments/fulfil";
import { addMonths } from "@/lib/payments/pricing";

/**
 * Runs against a real, disposable Postgres database (never the development one):
 *   TEST_DATABASE_URL=postgresql://…/gurukul_test npm run test:integration
 */
const enabled = !!process.env.TEST_DATABASE_URL;
vi.spyOn(console, "info").mockImplementation(() => {});
vi.spyOn(console, "log").mockImplementation(() => {});

const tag = `it${Date.now()}`;
let userId = "", courseA = "", courseB = "", bundleId = "", planId = "", couponId = "";
let n = 0;

async function makeOrder(items: { kind: "COURSE" | "BUNDLE" | "PLAN"; courseId?: string; bundleId?: string; planId?: string }[], total = 1000, withCoupon = false) {
  n++;
  return db.order.create({
    data: {
      number: `${tag}-${n}`, userId, subtotal: total, total, provider: "razorpay", providerOrderId: `order_${tag}_${n}`,
      couponId: withCoupon ? couponId : null,
      items: { create: items.map((i) => ({ ...i, title: "Item", unitPrice: total })) },
    },
  });
}

describe.skipIf(!enabled)("payment fulfilment (database)", () => {
  beforeAll(async () => {
    const cat = await db.category.create({ data: { name: "Test", slug: `cat-${tag}` } });
    const user = await db.user.create({ data: { email: `${tag}@example.test`, name: "Test Learner" } });
    userId = user.id;
    const mk = (s: string) => db.course.create({ data: { slug: `${s}-${tag}`, title: s, description: "Test", categoryId: cat.id, status: "PUBLISHED", accessType: "PAID", price: 1000 } });
    courseA = (await mk("a")).id;
    courseB = (await mk("b")).id;
    bundleId = (await db.bundle.create({ data: { slug: `bundle-${tag}`, title: "Bundle", price: 1500, courses: { create: [{ courseId: courseA }, { courseId: courseB }] } } })).id;
    planId = (await db.plan.create({ data: { slug: `plan-${tag}`, name: "Monthly", interval: "MONTH", price: 500 } })).id;
    couponId = (await db.coupon.create({ data: { code: `C${tag}`.toUpperCase(), discountType: "PERCENT", value: 10 } })).id;
  });

  afterAll(async () => {
    if (!userId) return;
    await db.order.deleteMany({ where: { userId } });
    await db.user.delete({ where: { id: userId } });
    await db.bundle.delete({ where: { id: bundleId } });
    await db.coupon.delete({ where: { id: couponId } });
    await db.course.deleteMany({ where: { id: { in: [courseA, courseB] } } });
    await db.plan.delete({ where: { id: planId } });
    await db.category.deleteMany({ where: { slug: `cat-${tag}` } });
    await db.$disconnect();
  });

  it("grants a course exactly once, even when checkout callback and webhook race", async () => {
    const order = await makeOrder([{ kind: "COURSE", courseId: courseA }], 1000, true);
    const pay = { provider: "razorpay", providerPaymentId: `pay_${tag}_1`, amount: 1000 };
    const results = await Promise.all([fulfilOrder(order.id, pay), fulfilOrder(order.id, pay), fulfilOrder(order.id, pay)]);
    expect(results.filter((r) => !r.alreadyProcessed)).toHaveLength(1);
    expect(await db.payment.count({ where: { orderId: order.id } })).toBe(1);
    expect(await db.invoice.count({ where: { orderId: order.id } })).toBe(1);
    expect((await db.coupon.findUniqueOrThrow({ where: { id: couponId } })).redeemedCount).toBe(1);
    expect((await db.course.findUniqueOrThrow({ where: { id: courseA } })).enrollmentCount).toBe(1);
    const e = await db.enrollment.findUniqueOrThrow({ where: { userId_courseId: { userId, courseId: courseA } } });
    expect(e).toMatchObject({ source: "PURCHASE", expiresAt: null });
  });

  it("rejects a payment whose amount does not match the order", async () => {
    const order = await makeOrder([{ kind: "COURSE", courseId: courseB }], 1000);
    await expect(fulfilOrder(order.id, { provider: "razorpay", providerPaymentId: `pay_${tag}_x`, amount: 1 })).rejects.toThrow(/mismatch/);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
    expect(await db.enrollment.count({ where: { userId, courseId: courseB } })).toBe(0);
  });

  it("records failures without granting access, then allows a retry to succeed", async () => {
    const order = await makeOrder([{ kind: "COURSE", courseId: courseB }], 1000);
    await markPaymentFailed(order.providerOrderId!, `pay_${tag}_f`, "card declined");
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("FAILED");
    await fulfilOrder(order.id, { provider: "razorpay", providerPaymentId: `pay_${tag}_f2`, amount: 1000 });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
  });

  it("refunds revoke purchased course access, idempotently", async () => {
    await markRefunded(`pay_${tag}_1`);
    await markRefunded(`pay_${tag}_1`);
    const e = await db.enrollment.findUniqueOrThrow({ where: { userId_courseId: { userId, courseId: courseA } } });
    expect(e.expiresAt).not.toBeNull();
    expect(await db.notification.count({ where: { userId, title: "Refund processed" } })).toBe(1);
    expect((await db.payment.findUniqueOrThrow({ where: { providerPaymentId: `pay_${tag}_1` } })).status).toBe("REFUNDED");
  });

  it("bundles grant every course and a refund removes them", async () => {
    const order = await makeOrder([{ kind: "BUNDLE", bundleId }], 1500);
    await fulfilOrder(order.id, { provider: "razorpay", providerPaymentId: `pay_${tag}_b`, amount: 1500 });
    const es = await db.enrollment.findMany({ where: { userId, courseId: { in: [courseA, courseB] } } });
    expect(es.every((e) => e.expiresAt === null)).toBe(true);
    await markRefunded(`pay_${tag}_b`);
    const after = await db.enrollment.findMany({ where: { userId, courseId: { in: [courseA, courseB] }, source: "BUNDLE" } });
    expect(after.length).toBe(2);
    expect(after.every((e) => e.expiresAt !== null)).toBe(true);
  });

  it("memberships stack periods, and a refund removes only the refunded period", async () => {
    const o1 = await makeOrder([{ kind: "PLAN", planId }], 500);
    await fulfilOrder(o1.id, { provider: "razorpay", providerPaymentId: `pay_${tag}_p1`, amount: 500 });
    const s1 = await db.subscription.findFirstOrThrow({ where: { userId } });
    const o2 = await makeOrder([{ kind: "PLAN", planId }], 500);
    await fulfilOrder(o2.id, { provider: "razorpay", providerPaymentId: `pay_${tag}_p2`, amount: 500 });
    const s2 = await db.subscription.findFirstOrThrow({ where: { userId } });
    expect(await db.subscription.count({ where: { userId } })).toBe(1);
    expect(s2.currentPeriodEnd.toISOString()).toBe(addMonths(s1.currentPeriodEnd, 1).toISOString());

    await markRefunded(`pay_${tag}_p2`);
    const s3 = await db.subscription.findFirstOrThrow({ where: { userId } });
    expect(s3.currentPeriodEnd.toISOString()).toBe(s1.currentPeriodEnd.toISOString());
    expect(s3.status).toBe("ACTIVE");

    await markRefunded(`pay_${tag}_p1`);
    const s4 = await db.subscription.findFirstOrThrow({ where: { userId } });
    expect(s4.status).toBe("EXPIRED");
  });
});
