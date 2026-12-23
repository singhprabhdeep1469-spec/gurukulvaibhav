import Link from "next/link";
import { BookOpen, CreditCard, IndianRupee, Users, Activity, Award } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { overviewStats, revenueByDay } from "@/lib/analytics";
import { AdminHeader, StatCard } from "@/components/admin/admin-header";
import { BarChart } from "@/components/admin/bar-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Table } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const user = await requirePermissionPage("admin:access");
  const showMoney = can(user.role, "commerce:manage");
  const [s, revenue, orders, topCourses, signups, unread, videosProcessing] = await Promise.all([
    overviewStats(),
    showMoney ? revenueByDay(30) : Promise.resolve([]),
    showMoney ? db.order.findMany({ where: { status: { not: "PENDING" } }, orderBy: { createdAt: "desc" }, take: 6, include: { user: { select: { name: true, email: true } } } }) : Promise.resolve([]),
    db.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { enrollmentCount: "desc" }, take: 6, select: { id: true, title: true, enrollmentCount: true, ratingAverage: true, ratingCount: true } }),
    db.user.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, email: true, createdAt: true } }),
    db.contactMessage.count({ where: { isRead: false } }),
    db.videoAsset.count({ where: { status: { in: ["WAITING_UPLOAD", "PROCESSING"] } } }),
  ]);
  return (
    <div className="space-y-8">
      <AdminHeader title="Namaste 🙏" description="An overview of your Gurukul." actions={can(user.role, "content:manage") ? <><Button asChild variant="outline"><Link href="/admin/import">Bulk import</Link></Button><Button asChild><Link href="/admin/courses/new">New course</Link></Button></> : null} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {showMoney ? <StatCard label="Revenue (30 days)" value={formatPrice(s.revenue30)} hint={`${formatPrice(s.revenueAll)} all time`} icon={<IndianRupee />} /> : null}
        <StatCard label="Students" value={s.students.toLocaleString("en-IN")} hint={`+${s.newStudents} in 30 days · ${s.activeLearners} active`} icon={<Users />} />
        <StatCard label="Active memberships" value={s.activeSubs} icon={<CreditCard />} />
        <StatCard label="Enrolments" value={s.enrollments.toLocaleString("en-IN")} hint={`${s.completionRate}% completed`} icon={<Award />} />
        <StatCard label="Published courses" value={s.published} hint={`${s.lessons} lessons · ${s.contentHours} h`} icon={<BookOpen />} />
        <StatCard label="Videos processing" value={videosProcessing} icon={<Activity />} />
      </div>
      {unread > 0 && can(user.role, "site:manage") ? <p className="rounded-xl bg-saffron-50 p-3 text-sm text-saffron-900">You have {unread} unread contact message{unread > 1 ? "s" : ""}. <Link className="underline" href="/admin/messages">Read them</Link></p> : null}
      {showMoney ? (
        <Card>
          <CardHeader><CardTitle>Revenue — last 30 days</CardTitle></CardHeader>
          <CardContent><BarChart data={revenue} label="Revenue" format={(v) => formatPrice(v)} /></CardContent>
        </Card>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Popular courses</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <thead><tr><th>Course</th><th>Students</th><th>Rating</th></tr></thead>
              <tbody>{topCourses.map((c) => <tr key={c.id}><td><Link className="hover:underline" href={`/admin/courses/${c.id}`}>{c.title}</Link></td><td>{c.enrollmentCount}</td><td>{c.ratingCount ? `${c.ratingAverage.toFixed(1)} (${c.ratingCount})` : "—"}</td></tr>)}</tbody>
            </Table>
          </CardContent>
        </Card>
        {showMoney ? (
          <Card>
            <CardHeader><CardTitle>Recent orders</CardTitle></CardHeader>
            <CardContent>
              {orders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
                <Table>
                  <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
                  <tbody>{orders.map((o) => <tr key={o.id}><td className="font-mono text-xs">{o.number}</td><td>{o.user.name ?? o.user.email}</td><td>{formatPrice(o.total)}</td><td><Badge variant={o.status === "PAID" ? "success" : "outline"}>{o.status.toLowerCase()}</Badge></td></tr>)}</tbody>
                </Table>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader><CardTitle>New members</CardTitle></CardHeader>
            <CardContent><ul className="space-y-2 text-sm">{signups.map((u) => <li key={u.id}>{u.name ?? u.email} <span className="text-muted">· {u.createdAt.toLocaleDateString("en-IN")}</span></li>)}</ul></CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
