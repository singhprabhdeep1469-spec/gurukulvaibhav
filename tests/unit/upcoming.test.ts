import { describe, expect, it } from "vitest";
import { COURSES } from "../../prisma/seed-data";
import { COURSE_NOTES } from "@/content/course-notes";
import { inkOn } from "@/lib/colour";
import { buildCourseWhere } from "@/lib/search";
import { widthInEms } from "@/lib/title-size";
import { isUpcoming, UPCOMING } from "@/lib/upcoming";

describe("announced courses", () => {
  it("lists a draft only when it has been announced", () => {
    expect(isUpcoming({ status: "DRAFT", isAnnounced: true })).toBe(true);
    expect(isUpcoming({ status: "DRAFT", isAnnounced: false })).toBe(false);
    // A published or archived course is never "coming soon", whatever the box says.
    expect(isUpcoming({ status: "PUBLISHED", isAnnounced: true })).toBe(false);
    expect(isUpcoming({ status: "ARCHIVED", isAnnounced: true })).toBe(false);
  });
  it("keeps the announced condition when filters are added", () => {
    const and = buildCourseWhere({ q: "rudram", level: "BEGINNER" }, UPCOMING).AND as unknown[];
    expect(and[0]).toEqual({ status: "DRAFT", isAnnounced: true });
    expect(and).toHaveLength(3);
  });
  it("has a note for every starter course, and none for a course that does not exist", () => {
    expect(Object.keys(COURSE_NOTES).sort()).toEqual(COURSES.map((c) => c.slug).sort());
  });
});

describe("stream colours", () => {
  it("chooses readable text", () => {
    expect(inkOn("#7a1f1f")).toBe("light");
    expect(inkOn("#85601f")).toBe("light");
    expect(inkOn("#e3cd92")).toBe("dark");
    expect(inkOn(null)).toBe("light");
    expect(inkOn("red")).toBe("light");
  });
});

describe("title sizing", () => {
  it("never underestimates a measured Sanskrit title by more than 5%", () => {
    // Widths in ems, measured from the Gotu font.
    const measured: [string, number][] = [["श्रीललितासहस्रनामस्तोत्रम्", 11.8], ["सन्ध्यावन्दनम्", 6.37], ["वैदिकसंस्कृतम्", 6.62], ["लघुन्यासः", 4.39], ["हनुमान चालीसा", 7.1], ["संस्कृतम्", 3.98]];
    for (const [t, w] of measured) expect(widthInEms(t), t).toBeGreaterThan(w * 0.95);
  });
});
