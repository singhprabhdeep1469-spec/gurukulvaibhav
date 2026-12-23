import type { Coupon, CouponScope, OrderItemKind } from "@prisma/client";

export type CouponCheck =
  | { ok: true; discount: number }
  | { ok: false; reason: string };

const SCOPE_FOR: Record<OrderItemKind, CouponScope> = { COURSE: "COURSES", PLAN: "PLANS", BUNDLE: "BUNDLES" };

/** Pure coupon evaluation (unit-tested). Amounts are in paise. */
export function evaluateCoupon(
  coupon: Pick<Coupon, "isActive" | "discountType" | "value" | "scope" | "maxRedemptions" | "redeemedCount" | "perUserLimit" | "minOrderAmount" | "validFrom" | "validUntil">,
  ctx: { subtotal: number; kind: OrderItemKind; userRedemptions: number; now?: Date },
): CouponCheck {
  const now = ctx.now ?? new Date();
  if (!coupon.isActive) return { ok: false, reason: "This coupon is no longer active." };
  if (coupon.validFrom && coupon.validFrom > now) return { ok: false, reason: "This coupon is not valid yet." };
  if (coupon.validUntil && coupon.validUntil < now) return { ok: false, reason: "This coupon has expired." };
  if (coupon.scope !== "ALL" && coupon.scope !== SCOPE_FOR[ctx.kind]) return { ok: false, reason: "This coupon does not apply to this item." };
  if (coupon.maxRedemptions != null && coupon.redeemedCount >= coupon.maxRedemptions) return { ok: false, reason: "This coupon has been fully redeemed." };
  if (ctx.userRedemptions >= coupon.perUserLimit) return { ok: false, reason: "You have already used this coupon." };
  if (ctx.subtotal < coupon.minOrderAmount) return { ok: false, reason: "Order amount is below the coupon minimum." };
  const raw = coupon.discountType === "PERCENT" ? Math.floor((ctx.subtotal * Math.min(coupon.value, 100)) / 100) : coupon.value;
  return { ok: true, discount: Math.max(0, Math.min(raw, ctx.subtotal)) };
}

/** Prices are tax-inclusive unless GST_PERCENT > 0, in which case tax is added on top. */
export function computeTotals(subtotal: number, discount: number, taxPercent: number) {
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round((taxable * taxPercent) / 100);
  return { subtotal, discount, tax, total: taxable + tax };
}

/** Add n months to a date, clamping to the end of month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

/** New period end when (re)purchasing a plan: extend from the later of now and the current end. */
export function extendPeriod(currentEnd: Date | null, interval: "MONTH" | "YEAR", count: number, now = new Date()) {
  const start = currentEnd && currentEnd > now ? currentEnd : now;
  return addMonths(start, interval === "YEAR" ? 12 * count : count);
}

export function orderNumber(now = new Date()) {
  const rand = Math.floor(Math.random() * 1e6).toString().padStart(6, "0");
  return `GK${now.getFullYear().toString().slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}-${rand}`;
}
