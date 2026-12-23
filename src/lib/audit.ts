import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/rate-limit";

/** Records an important administrative action. Never throws (auditing must not break the action). */
export async function audit(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: Prisma.InputJsonValue,
) {
  try {
    let ip: string | null = null;
    try {
      ip = await clientIp();
    } catch {
      ip = null; // outside a request scope (scripts/tests)
    }
    await db.auditLog.create({ data: { actorId, action, entityType, entityId: entityId ?? null, metadata, ip } });
  } catch (err) {
    console.error("[audit] failed to write audit log", err);
  }
}
