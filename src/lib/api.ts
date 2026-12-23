import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthorizationError } from "@/lib/auth/guards";
import { RateLimitError } from "@/lib/rate-limit";

export function jsonError(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Wrap route handlers with consistent error handling (no internal details leaked). */
export function handleApiError(err: unknown) {
  if (err instanceof ZodError) return jsonError(400, "Invalid request", { issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
  if (err instanceof AuthorizationError) return jsonError(err.message.includes("sign in") ? 401 : 403, err.message);
  if (err instanceof RateLimitError) return jsonError(429, err.message, { retryAfter: err.retryAfterSec });
  console.error("[api] unexpected error", err);
  return jsonError(500, "Internal error");
}
