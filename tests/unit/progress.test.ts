import { describe, expect, it } from "vitest";
import { displayStreak, localDateString, nextStreak, shouldAutoComplete } from "@/lib/progress";
import { generateCertificateCode, isCertificateEligible } from "@/lib/certificates";

describe("streaks", () => {
  it("starts, continues and resets", () => {
    expect(nextStreak(null, "2026-06-10", 0, 0)).toEqual({ current: 1, longest: 1 });
    expect(nextStreak("2026-06-09", "2026-06-10", 4, 4)).toEqual({ current: 5, longest: 5 });
    expect(nextStreak("2026-06-07", "2026-06-10", 4, 9)).toEqual({ current: 1, longest: 9 });
  });
  it("is unchanged on a second session the same day", () => {
    expect(nextStreak("2026-06-10", "2026-06-10", 3, 7)).toEqual({ current: 3, longest: 7 });
  });
  it("handles month and year boundaries", () => {
    expect(nextStreak("2026-02-28", "2026-03-01", 2, 2).current).toBe(3);
    expect(nextStreak("2026-12-31", "2027-01-01", 2, 2).current).toBe(3);
  });
  it("displays a lapsed streak as 0", () => {
    expect(displayStreak("2026-06-10", "2026-06-10", 5)).toBe(5);
    expect(displayStreak("2026-06-09", "2026-06-10", 5)).toBe(5);
    expect(displayStreak("2026-06-08", "2026-06-10", 5)).toBe(0);
    expect(displayStreak(null, "2026-06-10", 5)).toBe(0);
  });
  it("uses the learner's timezone for the calendar day", () => {
    const t = new Date("2026-06-10T20:00:00Z");
    expect(localDateString(t, "Asia/Kolkata")).toBe("2026-06-11");
    expect(localDateString(t, "America/New_York")).toBe("2026-06-10");
    expect(localDateString(t, "Not/AZone")).toBe("2026-06-10");
  });
});

describe("shouldAutoComplete", () => {
  it("completes at 90% or when the video ends", () => {
    expect(shouldAutoComplete(89, 100, false)).toBe(false);
    expect(shouldAutoComplete(90, 100, false)).toBe(true);
    expect(shouldAutoComplete(0, 0, true)).toBe(true);
    expect(shouldAutoComplete(10, 0, false)).toBe(false);
  });
});

describe("certificates", () => {
  it("generates unambiguous verification codes", () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateCertificateCode(new Date(2026, 0, 1))));
    expect(codes.size).toBe(500);
    for (const c of codes) expect(c).toMatch(/^GK-2026-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
  it("requires certificates enabled and minimum progress", () => {
    expect(isCertificateEligible({ certificateEnabled: true, certificateMinProgress: 100 }, 99)).toBe(false);
    expect(isCertificateEligible({ certificateEnabled: true, certificateMinProgress: 100 }, 100)).toBe(true);
    expect(isCertificateEligible({ certificateEnabled: false, certificateMinProgress: 0 }, 100)).toBe(false);
  });
});
