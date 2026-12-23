import { describe, expect, it } from "vitest";
import { addMonths, computeTotals, evaluateCoupon, extendPeriod, orderNumber } from "@/lib/payments/pricing";

const base = {
  isActive: true, discountType: "PERCENT" as const, value: 20, scope: "ALL" as const, maxRedemptions: null,
  redeemedCount: 0, perUserLimit: 1, minOrderAmount: 0, validFrom: null, validUntil: null,
};
const ctx = { subtotal: 249900, kind: "COURSE" as const, userRedemptions: 0, now: new Date("2026-06-01T00:00:00Z") };

describe("evaluateCoupon", () => {
  it("applies percentage discounts, rounding down to whole paise", () => {
    expect(evaluateCoupon(base, ctx)).toEqual({ ok: true, discount: 49980 });
    expect(evaluateCoupon({ ...base, value: 33 }, { ...ctx, subtotal: 1001 })).toEqual({ ok: true, discount: 330 });
  });
  it("caps fixed and >100% discounts at the subtotal", () => {
    expect(evaluateCoupon({ ...base, discountType: "FIXED", value: 999999 }, ctx)).toEqual({ ok: true, discount: 249900 });
    expect(evaluateCoupon({ ...base, value: 150 }, ctx)).toEqual({ ok: true, discount: 249900 });
  });
  it.each([
    [{ isActive: false }, {}, "no longer active"],
    [{ validFrom: new Date("2026-07-01") }, {}, "not valid yet"],
    [{ validUntil: new Date("2026-05-01") }, {}, "expired"],
    [{ scope: "PLANS" as const }, {}, "does not apply"],
    [{ maxRedemptions: 5, redeemedCount: 5 }, {}, "fully redeemed"],
    [{}, { userRedemptions: 1 }, "already used"],
    [{ minOrderAmount: 300000 }, {}, "below the coupon minimum"],
  ])("rejects %o", (over, ctxOver, reason) => {
    const r = evaluateCoupon({ ...base, ...over }, { ...ctx, ...ctxOver });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain(reason);
  });
  it("matches scope to item kind", () => {
    expect(evaluateCoupon({ ...base, scope: "PLANS" }, { ...ctx, kind: "PLAN" }).ok).toBe(true);
    expect(evaluateCoupon({ ...base, scope: "BUNDLES" }, { ...ctx, kind: "BUNDLE" }).ok).toBe(true);
    expect(evaluateCoupon({ ...base, scope: "COURSES" }, { ...ctx, kind: "BUNDLE" }).ok).toBe(false);
  });
});

describe("computeTotals", () => {
  it("treats prices as tax-inclusive when tax is 0", () => {
    expect(computeTotals(249900, 49980, 0)).toEqual({ subtotal: 249900, discount: 49980, tax: 0, total: 199920 });
  });
  it("adds tax on the discounted amount", () => {
    expect(computeTotals(10000, 2000, 18)).toEqual({ subtotal: 10000, discount: 2000, tax: 1440, total: 9440 });
  });
  it("never goes negative", () => {
    expect(computeTotals(1000, 5000, 18).total).toBe(0);
  });
});

describe("addMonths / extendPeriod", () => {
  it("clamps to the end of shorter months", () => {
    expect(addMonths(new Date("2026-01-31T10:00:00Z"), 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T00:00:00Z"), 1).toISOString().slice(0, 10)).toBe("2028-02-29");
    expect(addMonths(new Date("2026-03-31T00:00:00Z"), -1).toISOString().slice(0, 10)).toBe("2026-02-28");
  });
  it("crosses year boundaries", () => {
    expect(addMonths(new Date("2026-11-15T00:00:00Z"), 3).toISOString().slice(0, 10)).toBe("2027-02-15");
  });
  const now = new Date("2026-06-10T00:00:00Z");
  it("extends from now when the current period has ended", () => {
    expect(extendPeriod(new Date("2026-01-01"), "MONTH", 1, now).toISOString().slice(0, 10)).toBe("2026-07-10");
    expect(extendPeriod(null, "YEAR", 1, now).toISOString().slice(0, 10)).toBe("2027-06-10");
  });
  it("stacks on top of a period that is still running", () => {
    expect(extendPeriod(new Date("2026-08-01T00:00:00Z"), "MONTH", 2, now).toISOString().slice(0, 10)).toBe("2026-10-01");
  });
});

it("orderNumber has the GKyymm-nnnnnn shape", () => {
  expect(orderNumber(new Date(2026, 11, 5))).toMatch(/^GK2612-\d{6}$/);
});
