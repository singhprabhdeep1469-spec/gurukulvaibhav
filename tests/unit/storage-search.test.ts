import { describe, expect, it } from "vitest";
import { safeKey, signPayload, sniffMatches, verifySignature } from "@/lib/storage";
import { buildCourseWhere, normalizeQuery } from "@/lib/search";
import { parseTimestamp, slugify, formatDuration } from "@/lib/utils";

describe("storage safety", () => {
  it("rejects path traversal", () => {
    expect(safeKey("/resources/a.pdf")).toBe("resources/a.pdf");
    expect(safeKey("resources/./x/../a.pdf")).toBe("resources/a.pdf");
    expect(() => safeKey("../etc/passwd")).toThrow();
    expect(() => safeKey("resources/../../secret")).toThrow();
    expect(() => safeKey("a\0b")).toThrow();
  });
  it("signs and verifies URLs", () => {
    const sig = signPayload("videos/a.mp4:123");
    expect(verifySignature("videos/a.mp4:123", sig)).toBe(true);
    expect(verifySignature("videos/a.mp4:124", sig)).toBe(false);
    expect(verifySignature("videos/a.mp4:123", "short")).toBe(false);
  });
  it("checks magic bytes instead of trusting the declared MIME type", () => {
    expect(sniffMatches(Buffer.from("%PDF-1.7 ..."), "application/pdf")).toBe(true);
    expect(sniffMatches(Buffer.from("<html>"), "application/pdf")).toBe(false);
    expect(sniffMatches(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), "image/png")).toBe(true);
    expect(sniffMatches(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/png")).toBe(false);
    expect(sniffMatches(Buffer.from("\uFEFFWEBVTT\n\n"), "text/vtt")).toBe(true);
    expect(sniffMatches(Buffer.from("1\n00:00"), "text/vtt")).toBe(false);
  });
});

describe("catalog search", () => {
  it("normalizes diacritics so IAST and plain spellings match", () => {
    expect(normalizeQuery("  Śrī   Rudram ")).toBe("sri rudram");
  });
  it("builds filters, always restricted to published courses", () => {
    const where = buildCourseWhere({ q: "gita chapter", category: "bhagavad-gita", price: "free", duration: "long" });
    const and = where.AND as unknown[];
    expect(and[0]).toEqual({ status: "PUBLISHED" });
    expect(and).toHaveLength(6);
    expect(and).toContainEqual({ accessType: "FREE" });
    expect(and).toContainEqual({ totalDurationSec: { gte: 36000 } });
    expect(buildCourseWhere({}).AND).toEqual([{ status: "PUBLISHED" }]);
  });
});

describe("utils", () => {
  it("slugify / formatDuration / parseTimestamp", () => {
    expect(slugify("Śrī Rudram — Namakam!")).toBe("sri-rudram-namakam");
    expect(formatDuration(3 * 3600 + 25 * 60)).toMatch(/3h 25m/);
    expect(parseTimestamp("1:02:03")).toBe(3723);
    expect(parseTimestamp("4:05")).toBe(245);
    expect(parseTimestamp("abc")).toBeNull();
  });
});
