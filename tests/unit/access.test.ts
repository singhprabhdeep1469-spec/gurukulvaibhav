import { describe, expect, it } from "vitest";
import { decideCourseAccess } from "@/lib/access";
import { can } from "@/lib/auth/permissions";

const now = new Date("2026-06-01T00:00:00Z");
const paid = { accessType: "PAID" as const, includedInSubscription: false, status: "PUBLISHED" as const };
const d = (o: Partial<Parameters<typeof decideCourseAccess>[0]>) =>
  decideCourseAccess({ role: "STUDENT", course: paid, enrollment: null, hasActiveSubscription: false, now, ...o });

describe("decideCourseAccess", () => {
  it("denies anonymous visitors, even on free courses", () => {
    expect(d({ role: null, course: { ...paid, accessType: "FREE" } }).canWatch).toBe(false);
  });
  it("lets staff preview anything, including drafts", () => {
    expect(d({ role: "INSTRUCTOR", course: { ...paid, status: "DRAFT" } })).toEqual({ canWatch: true, reason: "staff" });
  });
  it("hides unpublished courses from students even if enrolled", () => {
    expect(d({ course: { ...paid, status: "ARCHIVED" }, enrollment: { expiresAt: null } }).canWatch).toBe(false);
  });
  it("grants free courses to signed-in students", () => {
    expect(d({ course: { ...paid, accessType: "FREE" } })).toEqual({ canWatch: true, reason: "free" });
  });
  it("respects enrollment expiry (refunds set expiresAt)", () => {
    expect(d({ enrollment: { expiresAt: null } }).reason).toBe("enrolled");
    expect(d({ enrollment: { expiresAt: new Date("2026-07-01") } }).reason).toBe("enrolled");
    expect(d({ enrollment: { expiresAt: new Date("2026-05-01") } }).canWatch).toBe(false);
  });
  it("grants subscription courses and paid courses included in membership", () => {
    expect(d({ course: { ...paid, accessType: "SUBSCRIPTION" }, hasActiveSubscription: true }).reason).toBe("subscription");
    expect(d({ course: { ...paid, includedInSubscription: true }, hasActiveSubscription: true }).reason).toBe("subscription");
    expect(d({ hasActiveSubscription: true }).canWatch).toBe(false);
    expect(d({ course: { ...paid, accessType: "SUBSCRIPTION" } }).canWatch).toBe(false);
  });
});

describe("permissions", () => {
  it("never gives students admin access", () => {
    expect(can("STUDENT", "admin:access")).toBe(false);
    expect(can(null, "admin:access")).toBe(false);
  });
  it("separates content managers from commerce and settings", () => {
    expect(can("CONTENT_MANAGER", "content:manage")).toBe(true);
    expect(can("CONTENT_MANAGER", "commerce:manage")).toBe(false);
    expect(can("INSTRUCTOR", "content:manage")).toBe(false);
    expect(can("ADMIN", "commerce:manage")).toBe(true);
  });
});
