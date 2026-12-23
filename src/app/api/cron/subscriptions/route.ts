import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Daily housekeeping (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`):
 * expires lapsed memberships, notifies members whose access ends in 3 days, and prunes old rate-limit buckets.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const now = new Date();
  const expired = await db.subscription.updateMany({ where: { status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] }, currentPeriodEnd: { lte: now } }, data: { status: "EXPIRED" } });

  const soon = new Date(now.getTime() + 3 * 86400_000);
  const dayAfter = new Date(soon.getTime() + 86400_000);
  const ending = await db.subscription.findMany({ where: { status: { in: ["ACTIVE", "TRIALING"] }, currentPeriodEnd: { gte: soon, lt: dayAfter } }, include: { plan: true } });
  for (const s of ending) {
    await db.notification.create({
      data: { userId: s.userId, type: "subscription", title: "Your membership ends soon", body: `${s.plan.name} access ends on ${s.currentPeriodEnd.toDateString()}. Renew to keep learning.`, link: "/account/billing" },
    });
  }
  const pruned = await db.rateLimitBucket.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 86400_000) } } });
  return NextResponse.json({ ok: true, expired: expired.count, reminded: ending.length, prunedBuckets: pruned.count });
}
