import "server-only";
import { db } from "@/lib/db";

export type DailyPoint = { day: string; value: number };

function fillDays(rows: { day: Date; value: number | bigint | null }[], days: number): DailyPoint[] {
  const map = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), Number(r.value ?? 0)]));
  const out: DailyPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10);
    out.push({ day: d, value: map.get(d) ?? 0 });
  }
  return out;
}

export async function revenueByDay(days = 30) {
  const rows = await db.$queryRaw<{ day: Date; value: bigint }[]>`
    SELECT date_trunc('day', "paidAt") AS day, SUM("total")::bigint AS value
    FROM "Order" WHERE status = 'PAID' AND "paidAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY 1 ORDER BY 1`;
  return fillDays(rows, days);
}

export async function signupsByDay(days = 30) {
  const rows = await db.$queryRaw<{ day: Date; value: bigint }[]>`
    SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS value
    FROM "User" WHERE "createdAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY 1 ORDER BY 1`;
  return fillDays(rows, days);
}

export async function watchMinutesByDay(days = 30) {
  const rows = await db.$queryRaw<{ day: Date; value: bigint }[]>`
    SELECT "date"::timestamp AS day, (SUM("seconds") / 60)::bigint AS value
    FROM "LearningDay" WHERE "date" >= (now() - (${days}::int * interval '1 day'))::date
    GROUP BY 1 ORDER BY 1`;
  return fillDays(rows, days);
}

export async function overviewStats() {
  const since30 = new Date(Date.now() - 30 * 86400_000);
  const [students, newStudents, activeSubs, revenue30, revenueAll, enrollments, completions, published, lessons, hours, activeLearners] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.user.count({ where: { role: "STUDENT", createdAt: { gte: since30 } } }),
    db.subscription.count({ where: { status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] }, currentPeriodEnd: { gt: new Date() } } }),
    db.order.aggregate({ _sum: { total: true }, where: { status: "PAID", paidAt: { gte: since30 } } }),
    db.order.aggregate({ _sum: { total: true }, where: { status: "PAID" } }),
    db.enrollment.count(),
    db.enrollment.count({ where: { completedAt: { not: null } } }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.lesson.count(),
    db.course.aggregate({ _sum: { totalDurationSec: true } }),
    db.learningDay.groupBy({ by: ["userId"], where: { date: { gte: since30 } } }).then((r) => r.length),
  ]);
  return {
    students,
    newStudents,
    activeSubs,
    revenue30: revenue30._sum.total ?? 0,
    revenueAll: revenueAll._sum.total ?? 0,
    enrollments,
    completions,
    completionRate: enrollments ? Math.round((completions / enrollments) * 100) : 0,
    published,
    lessons,
    contentHours: Math.round((hours._sum.totalDurationSec ?? 0) / 3600),
    activeLearners,
  };
}
