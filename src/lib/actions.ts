import "server-only";
import { z } from "zod";
import { AuthorizationError } from "@/lib/auth/guards";
import { RateLimitError } from "@/lib/rate-limit";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const initialActionState: ActionResult = { ok: true };

export function fieldErrorsOf(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Converts thrown errors into a user-safe ActionResult. Unknown errors are logged, not leaked. */
export function toActionError(err: unknown): ActionResult<never> {
  if (err instanceof z.ZodError) return { ok: false, error: "Please check the highlighted fields.", fieldErrors: fieldErrorsOf(err) };
  if (err instanceof AuthorizationError || err instanceof RateLimitError) return { ok: false, error: err.message };
  if (err instanceof UserFacingError) return { ok: false, error: err.message };
  if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw err;
  console.error("[action] unexpected error", err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** An error whose message is safe to show to users. */
export class UserFacingError extends Error {}

/** Read a FormData into a plain object (multi-value keys become arrays when listed). */
export function formToObject(fd: FormData, arrays: string[] = []) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (arrays.includes(k)) {
      const list = obj[k] as unknown[] | undefined;
      if (list) list.push(v);
      else obj[k] = [v];
    } else obj[k] = v;
  }
  for (const a of arrays) if (!(a in obj)) obj[a] = [];
  return obj;
}

// Shared zod helpers
export const zText = (max = 200) => z.string().trim().max(max);
export const zRequired = (max = 200, label = "This field") => z.string().trim().min(1, `${label} is required`).max(max);
export const zOptional = (max = 2000) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
export const zCheckbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal(""), z.literal("false"), z.literal("0"), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true" || v === "1");
export const zInt = (min = 0, max = 1_000_000_000) => z.coerce.number().int().min(min).max(max);
export const zLines = z.string().optional().transform((v) => (v ?? "").split("\n").map((s) => s.trim()).filter(Boolean));
export const zCsv = z.string().optional().transform((v) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean));
export { zEmail, zPassword } from "@/lib/validation";
/** Rupees in a form -> paise */
export const zRupees = z.coerce.number().min(0).max(10_000_000).transform((v) => Math.round(v * 100));
export const zSlug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens").max(80);
