import "server-only";
import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/guards";
import type { Permission } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { type ActionResult, toActionError } from "@/lib/actions";

type Ctx = { userId: string; audit: (action: string, entityType: string, entityId?: string | null, meta?: Record<string, unknown>) => Promise<void> };

/**
 * Wraps an admin mutation: server-side permission check (never trust the UI), consistent error
 * handling, and an audit-log helper bound to the acting user.
 */
export async function adminAction<T = undefined>(permission: Permission, fn: (ctx: Ctx) => Promise<ActionResult<T> | void>, revalidate: string[] = []): Promise<ActionResult<T>> {
  try {
    const user = await assertPermission(permission);
    const ctx: Ctx = { userId: user.id, audit: (a, t, id, meta) => audit(user.id, a, t, id, meta as never) };
    const res = (await fn(ctx)) ?? { ok: true as const, message: "Saved." };
    for (const p of revalidate) revalidatePath(p, "layout");
    return res as ActionResult<T>;
  } catch (e) {
    return toActionError(e);
  }
}

export function fdObject(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) o[k] = v;
  return o;
}
