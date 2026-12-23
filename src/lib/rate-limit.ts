import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

export class RateLimitError extends Error {
  constructor(public retryAfterSec: number) {
    super(`Too many attempts. Please try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`);
    this.name = "RateLimitError";
  }
}

/**
 * Fixed-window rate limiter stored in Postgres so it works across serverless instances.
 * Returns { ok, remaining, retryAfterSec }.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const now = new Date();
  const windowStartCutoff = new Date(now.getTime() - windowSec * 1000);
  // Single atomic upsert: reset the window if it expired, otherwise increment.
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "windowStart") VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."windowStart" < ${windowStartCutoff} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimitBucket"."windowStart" < ${windowStartCutoff} THEN ${now} ELSE "RateLimitBucket"."windowStart" END
    RETURNING "count", "windowStart"`;
  const row = rows[0]!;
  const retryAfterSec = Math.max(0, Math.ceil((row.windowStart.getTime() + windowSec * 1000 - now.getTime()) / 1000));
  return { ok: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfterSec };
}

export async function enforceRateLimit(key: string, limit: number, windowSec: number) {
  const res = await rateLimit(key, limit, windowSec);
  if (!res.ok) throw new RateLimitError(res.retryAfterSec);
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
