import Papa from "papaparse";
import { z } from "zod";

/** Pure parsing/validation for bulk lesson import — no database access, so it is unit-testable. */
export const CSV_COLUMNS = [
  "course_slug",
  "course_title",
  "category_slug",
  "module_title",
  "lesson_title",
  "lesson_slug",
  "lesson_order",
  "description",
  "video_provider",
  "video_ref",
  "duration_min",
  "is_preview",
  "status",
] as const;

const yes = (v: string) => ["1", "true", "yes", "y"].includes(v.trim().toLowerCase());
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const toSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

const rowSchema = z
  .object({
    course_slug: z.string().trim().regex(slugRe, "course_slug must be lowercase-with-hyphens"),
    course_title: z.string().trim().max(160).optional().default(""),
    category_slug: z.string().trim().max(80).optional().default(""),
    module_title: z.string().trim().min(1, "module_title is required").max(160),
    lesson_title: z.string().trim().min(1, "lesson_title is required").max(200),
    lesson_slug: z.string().trim().max(80).optional().default(""),
    lesson_order: z.string().trim().optional().default(""),
    description: z.string().trim().max(20000).optional().default(""),
    video_provider: z.string().trim().toLowerCase().optional().default(""),
    video_ref: z.string().trim().max(2000).optional().default(""),
    duration_min: z.string().trim().optional().default(""),
    is_preview: z.string().optional().default(""),
    status: z.string().trim().toUpperCase().optional().default("PUBLISHED"),
  })
  .transform((r, ctx) => {
    const order = r.lesson_order ? Number(r.lesson_order) : null;
    if (order !== null && (!Number.isInteger(order) || order < 0)) ctx.addIssue({ code: "custom", message: "lesson_order must be a whole number" });
    const duration = r.duration_min ? Number(r.duration_min) : null;
    if (duration !== null && (!Number.isFinite(duration) || duration < 0 || duration > 1000)) ctx.addIssue({ code: "custom", message: "duration_min must be between 0 and 1000" });
    const provider = r.video_provider || (r.video_ref ? "external" : "");
    if (provider && !["external", "mux", "cloudflare", "s3"].includes(provider)) ctx.addIssue({ code: "custom", message: "video_provider must be external, mux, cloudflare or s3" });
    if (provider && !r.video_ref) ctx.addIssue({ code: "custom", message: "video_ref is required when video_provider is set" });
    if (provider === "external" && r.video_ref && !/^(https:\/\/|\/)/.test(r.video_ref)) ctx.addIssue({ code: "custom", message: "external video_ref must be an https URL" });
    const status = r.status || "PUBLISHED";
    if (!["PUBLISHED", "DRAFT"].includes(status)) ctx.addIssue({ code: "custom", message: "status must be PUBLISHED or DRAFT" });
    const lessonSlug = r.lesson_slug || toSlug(r.lesson_title);
    if (!slugRe.test(lessonSlug)) ctx.addIssue({ code: "custom", message: "lesson_slug is invalid" });
    return {
      courseSlug: r.course_slug,
      courseTitle: r.course_title,
      categorySlug: r.category_slug,
      moduleTitle: r.module_title,
      lessonTitle: r.lesson_title,
      lessonSlug,
      lessonOrder: order,
      description: r.description || null,
      videoProvider: (provider || null) as "external" | "mux" | "cloudflare" | "s3" | null,
      videoRef: r.video_ref || null,
      durationSec: duration !== null ? Math.round(duration * 60) : null,
      isPreview: yes(r.is_preview),
      status: status as "PUBLISHED" | "DRAFT",
    };
  });

export type ImportRow = z.output<typeof rowSchema>;
export type RowError = { line: number; message: string };

export const MAX_IMPORT_ROWS = 5000;

export function parseLessonsCsv(text: string): { rows: (ImportRow & { line: number })[]; errors: RowError[] } {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_") });
  const errors: RowError[] = parsed.errors.map((e) => ({ line: (e.row ?? 0) + 2, message: e.message }));
  const missing = ["course_slug", "module_title", "lesson_title"].filter((c) => !parsed.meta.fields?.includes(c));
  if (missing.length) return { rows: [], errors: [{ line: 1, message: `Missing required column(s): ${missing.join(", ")}` }] };
  if (parsed.data.length > MAX_IMPORT_ROWS) return { rows: [], errors: [{ line: 1, message: `Too many rows (${parsed.data.length}). Split the file into batches of ${MAX_IMPORT_ROWS}.` }] };
  const rows: (ImportRow & { line: number })[] = [];
  const seen = new Map<string, number>();
  parsed.data.forEach((raw, i) => {
    const line = i + 2;
    const r = rowSchema.safeParse(raw);
    if (!r.success) {
      errors.push({ line, message: r.error.issues.map((x) => x.message).join("; ") });
      return;
    }
    const key = `${r.data.courseSlug}/${r.data.lessonSlug}`;
    if (seen.has(key)) errors.push({ line, message: `Duplicate lesson slug "${r.data.lessonSlug}" (also on line ${seen.get(key)})` });
    else seen.set(key, line);
    rows.push({ ...r.data, line });
  });
  return { rows, errors };
}
