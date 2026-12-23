import { describe, expect, it } from "vitest";
import { CSV_COLUMNS, parseLessonsCsv } from "@/lib/import/lessons-csv";
import { parseGlosses, parseVersesCsv } from "@/lib/import/verses-csv";

const header = CSV_COLUMNS.join(",");

describe("parseLessonsCsv", () => {
  it("parses valid rows and derives slugs and seconds", () => {
    const { rows, errors } = parseLessonsCsv(
      `\uFEFF${header}\nsri-rudram,,,"Anuvaka 1","Namaste Rudra Manyava",,1,"Intro",external,https://cdn.example.com/a.m3u8,12.5,yes,\n`,
    );
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ line: 2, courseSlug: "sri-rudram", lessonSlug: "namaste-rudra-manyava", lessonOrder: 1, durationSec: 750, isPreview: true, status: "PUBLISHED", videoProvider: "external" });
  });

  it("accepts a minimal file with only required columns", () => {
    const { rows, errors } = parseLessonsCsv("Course Slug,Module Title,Lesson Title\ngita,Chapter 1,Arjuna's Dilemma\n");
    expect(errors).toEqual([]);
    expect(rows[0].lessonSlug).toBe("arjuna-s-dilemma");
    expect(rows[0].videoProvider).toBeNull();
  });

  it("reports missing columns", () => {
    expect(parseLessonsCsv("course_slug,lesson_title\na,b\n").errors[0].message).toMatch(/module_title/);
  });

  it("reports per-line validation errors with line numbers", () => {
    const csv = [
      header,
      "Bad Slug,,,M,L,,,,,,,,",
      "ok,,,M,L,,x,,,,,,",
      "ok,,,M,L2,,,,vimeo,abc,,,",
      "ok,,,M,L3,,,,external,http://insecure,,,",
      "ok,,,M,L4,,,,,,,,ARCHIVED",
      "ok,,,M,Same,,,,,,,,",
      "ok,,,M,Same,,,,,,,,",
    ].join("\n");
    const { errors } = parseLessonsCsv(csv);
    const byLine = Object.fromEntries(errors.map((e) => [e.line, e.message]));
    expect(byLine[2]).toMatch(/course_slug/);
    expect(byLine[3]).toMatch(/lesson_order/);
    expect(byLine[4]).toMatch(/video_provider/);
    expect(byLine[5]).toMatch(/https/);
    expect(byLine[6]).toMatch(/status/);
    expect(byLine[8]).toMatch(/Duplicate.*line 7/);
  });
});

describe("parseVersesCsv", () => {
  it("parses sections, translations in any language and glosses", () => {
    const csv = [
      "section,reference,number,devanagari,transliteration,translation_en,translation_hi,words_en,source",
      '"Namakam / Anuvaka 1",1.1,1,"नमस्ते","namaste","[sample] salutation","[नमूना]","नमः|namaḥ|salutation; ते|te|to you",Sample',
    ].join("\n");
    const { rows, errors } = parseVersesCsv(csv);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      sectionPath: ["Namakam", "Anuvaka 1"], reference: "1.1", number: 1, devanagari: "नमस्ते",
      translations: [{ language: "en", content: "[sample] salutation" }, { language: "hi", content: "[नमूना]" }],
      source: "Sample",
    });
    expect(rows[0].words).toHaveLength(2);
  });
  it("requires devanagari and whole verse numbers", () => {
    expect(parseVersesCsv("reference\n1\n").errors[0].message).toMatch(/devanagari/);
    const { errors } = parseVersesCsv("devanagari,number\n,1\nक,1.5\n");
    expect(errors.map((e) => e.line)).toEqual([2, 3]);
  });
  it("parseGlosses drops incomplete entries and keeps pipes in meanings", () => {
    expect(parseGlosses("a|x|one; b||two; c|; |y|z; d|w|m|n")).toEqual([
      { word: "a", transliteration: "x", meaning: "one" },
      { word: "b", transliteration: null, meaning: "two" },
      { word: "d", transliteration: "w", meaning: "m|n" },
    ]);
  });
});
