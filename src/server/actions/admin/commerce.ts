"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, UserFacingError, zCheckbox, zInt, zLines, zOptional, zRupees, zSlug } from "@/lib/actions";
import { paymentProvider } from "@/lib/payments";
import { markRefunded } from "@/lib/payments/fulfil";
import { slugify } from "@/lib/utils";
import { adminAction, fdObject } from "./_helpers";

const SITE = ["/"];
const optionalRupees = z.union([zRupees, z.literal("").transform(() => null)]).optional().nullable();

const planSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.union([zSlug, z.literal("")]).optional(),
  description: zOptional(1000),
  interval: z.enum(["MONTH", "YEAR"]),
  intervalCount: zInt(1, 36).default(1),
  price: zRupees,
  compareAtPrice: optionalRupees,
  trialDays: zInt(0, 90).default(0),
  features: zLines,
  isActive: zCheckbox,
  isHighlighted: zCheckbox,
  sortOrder: zInt(-100, 100).default(0),
});

export async function savePlan(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("commerce:manage", async (ctx) => {
    const d = planSchema.parse(fdObject(fd));
    if (d.price <= 0) throw new UserFacingError("Plans need a price above ₹0.");
    const slug = d.slug || slugify(d.name);
    if (await db.plan.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError("Slug already used.");
    const p = id ? await db.plan.update({ where: { id }, data: { ...d, slug } }) : await db.plan.create({ data: { ...d, slug } });
    await ctx.audit(id ? "plan.update" : "plan.create", "Plan", p.id, { price: p.price });
    return { ok: true, message: "Plan saved." };
  }, SITE);
}

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/, "3–40 letters, numbers, - or _"),
  description: zOptional(300),
  discountType: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive("Enter a discount"),
  scope: z.enum(["ALL", "COURSES", "PLANS", "BUNDLES"]),
  maxRedemptions: z.union([z.coerce.number().int().min(1), z.literal("").transform(() => null)]).optional().nullable(),
  perUserLimit: zInt(1, 100).default(1),
  minOrderAmount: z.union([zRupees, z.literal("").transform(() => 0)]).optional().default(0),
  validFrom: zOptional(30),
  validUntil: zOptional(30),
  isActive: zCheckbox,
});

export async function saveCoupon(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("commerce:manage", async (ctx) => {
    const d = couponSchema.parse(fdObject(fd));
    if (d.discountType === "PERCENT" && (d.value > 100 || !Number.isInteger(d.value))) throw new UserFacingError("Percent discounts must be a whole number from 1 to 100.");
    const value = d.discountType === "FIXED" ? Math.round(d.value * 100) : d.value;
    const validFrom = d.validFrom ? new Date(d.validFrom) : null;
    const validUntil = d.validUntil ? new Date(d.validUntil) : null;
    if (validFrom && validUntil && validUntil <= validFrom) throw new UserFacingError("End date must be after start date.");
    if (await db.coupon.findFirst({ where: { code: d.code, NOT: id ? { id } : undefined } })) throw new UserFacingError("That code already exists.");
    const data = { ...d, value, validFrom, validUntil, minOrderAmount: d.minOrderAmount ?? 0 };
    const c = id ? await db.coupon.update({ where: { id }, data }) : await db.coupon.create({ data });
    await ctx.audit(id ? "coupon.update" : "coupon.create", "Coupon", c.id, { code: c.code });
    return { ok: true, message: "Coupon saved." };
  });
}

const bundleSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.union([zSlug, z.literal("")]).optional(),
  description: zOptional(5000),
  coverImage: zOptional(500),
  price: zRupees,
  compareAtPrice: optionalRupees,
  isActive: zCheckbox,
});

export async function saveBundle(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("commerce:manage", async (ctx) => {
    const d = bundleSchema.parse(fdObject(fd));
    const courseIds = fd.getAll("courseIds").map(String).filter(Boolean);
    if (courseIds.length < 2) throw new UserFacingError("A bundle needs at least two courses.");
    if (d.price <= 0) throw new UserFacingError("Bundles need a price above ₹0.");
    const slug = d.slug || slugify(d.title);
    if (await db.bundle.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError("Slug already used.");
    const b = await db.$transaction(async (tx) => {
      const b = id ? await tx.bundle.update({ where: { id }, data: { ...d, slug } }) : await tx.bundle.create({ data: { ...d, slug } });
      await tx.bundleCourse.deleteMany({ where: { bundleId: b.id } });
      await tx.bundleCourse.createMany({ data: courseIds.map((courseId, i) => ({ bundleId: b.id, courseId, sortOrder: i })) });
      return b;
    });
    await ctx.audit(id ? "bundle.update" : "bundle.create", "Bundle", b.id, { courses: courseIds.length });
    return { ok: true, message: "Bundle saved." };
  }, SITE);
}

/** Admin-initiated full refund. Calls the provider, then revokes access (idempotent with the refund webhook). */
export async function refundOrder(orderId: string) {
  return adminAction("commerce:manage", async (ctx) => {
    const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: { where: { status: "CAPTURED" } } } });
    if (!order || order.status !== "PAID") throw new UserFacingError("Only paid orders can be refunded.");
    const payment = order.payments[0];
    if (!payment) throw new UserFacingError("No captured payment found for this order.");
    if (payment.provider !== "free") await paymentProvider(payment.provider === "dev" ? "dev" : "razorpay").refund(payment.providerPaymentId, payment.amount);
    await markRefunded(payment.providerPaymentId);
    await ctx.audit("order.refund", "Order", orderId, { amount: payment.amount, provider: payment.provider });
    return { ok: true, message: "Refunded and access removed." };
  }, ["/admin/orders"]);
}
