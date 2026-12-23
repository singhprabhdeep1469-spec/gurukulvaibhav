import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { revenueByDay, signupsByDay, watchMinutesByDay } from "@/lib/analytics";
import { AdminHeader } from "@/components/admin/admin-header";
import { BarChart } from "@/components/admin/bar-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, Table } from "@/components/ui/misc";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await requirePermissionPage("analytics:view");
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const showMoney = can(user.role, "commerce:manage");
  const [revenue, signups, minutes, courses, planMix] = await Promise.all([
    showMoney ? revenueByDay(days) : Promise.resolve([]),
    signupsByDay(days),
    watchMinutesByDay(days),
    db.course.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { enrollmentCount: "desc" },
      take: 25,
      select: { id: true, title: true, enrollmentCount: true, _count: { select: { enrollments: { where: { completedAt: { not: null } } } } } },
    }),
    showMoney ? db.subscription.groupBy({ by: ["planId", "status"], _count: true }) : Promise.resolve([]),
  ]);
  const plans = showMoney ? await db.plan.findMany({ select: { id: true, name: true } }) : [];
  const avgProgress = await db.enrollment.groupBy({ by: ["courseId"], _avg: { progressPercent: true } });
  const avg = new Map(avgProgress.map((a) => [a.courseId, Math.round(a._avg.progressPercent ?? 0)]));
  return (
    <div className="space-y-6">
      <AdminHeader title="Analytics" description="Learning engagement, growth and revenue." actions={[7, 30, 90].map((d) => <Link key={d} href={`?days=${d}`} className={`rounded-full px-3 py-1 text-sm ${d === days ? "bg-maroon-700 text-ivory" : "border border-sand"}`}>{d} days</Link>)} />
      <div className="grid gap-6 xl:grid-cols-2">
        {showMoney ? <Card><CardHeader><CardTitle>Revenue</CardTitle></CardHeader><CardContent><BarChart data={revenue} label="Revenue" format={(v) => formatPrice(v)} /></CardContent></Card> : null}
        <Card><CardHeader><CardTitle>New sign-ups</CardTitle></CardHeader><CardContent><BarChart data={signups} label="Sign-ups" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Minutes watched</CardTitle></CardHeader><CardContent><BarChart data={minutes} label="Minutes watched" format={(v) => `${v} min`} /></CardContent></Card>
        {showMoney ? (
          <Card><CardHeader><CardTitle>Memberships by plan</CardTitle></CardHeader><CardContent>
            <Table><thead><tr><th>Plan</th><th>Status</th><th>Count</th></tr></thead><tbody>{planMix.map((p) => <tr key={p.planId + p.status}><td>{plans.find((x) => x.id === p.planId)?.name}</td><td>{p.status.toLowerCase()}</td><td>{p._count}</td></tr>)}</tbody></Table>
          </CardContent></Card>
        ) : null}
      </div>
      <Card>
        <CardHeader><CardTitle>Course completion</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><th>Course</th><th>Enrolled</th><th>Completed</th><th className="w-64">Average progress</th></tr></thead>
            <tbody>{courses.map((c) => <tr key={c.id}><td>{c.title}</td><td>{c.enrollmentCount}</td><td>{c._count.enrollments}</td><td><Progress value={avg.get(c.id) ?? 0} label={`${avg.get(c.id) ?? 0}%`} /></td></tr>)}</tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
