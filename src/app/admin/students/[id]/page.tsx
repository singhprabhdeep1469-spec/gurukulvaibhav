import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { AdminHeader, StatCard } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { Avatar, Badge, Progress, Table } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/input";
import { grantCourse, grantMembership, markEmailVerified, revokeEnrollment, setUserActive, updateUserAccount } from "@/server/actions/admin/people";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Student" };

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePermissionPage("students:manage");
  const { id } = await params;
  const u = await db.user.findUnique({
    where: { id },
    include: {
      profile: true,
      enrollments: { orderBy: { lastAccessedAt: { sort: "desc", nulls: "last" } }, include: { course: { select: { title: true, slug: true } } } },
      subscriptions: { orderBy: { currentPeriodEnd: "desc" }, include: { plan: { select: { name: true } } } },
      orders: { orderBy: { createdAt: "desc" }, take: 20 },
      certificates: { include: { course: { select: { title: true } } } },
      accounts: { select: { provider: true } },
    },
  });
  if (!u) notFound();
  const [courses, plans, recent] = await Promise.all([
    db.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.plan.findMany({ where: { isActive: true }, select: { id: true, name: true } }),
    db.lessonProgress.findMany({ where: { userId: id }, orderBy: { lastWatchedAt: "desc" }, take: 10, include: { lesson: { select: { title: true, course: { select: { title: true } } } } } }),
  ]);
  const now = new Date();
  return (
    <div className="max-w-6xl space-y-6">
      <AdminHeader
        title={u.name ?? u.email}
        back={{ href: "/admin/students", label: "Students" }}
        description={`${u.email} · joined ${u.createdAt.toLocaleDateString("en-IN")} · sign-in: ${["password", ...u.accounts.map((a) => a.provider)].join(", ")}`}
        actions={
          <>
            {!u.emailVerified ? <ActionButton size="sm" variant="outline" action={markEmailVerified.bind(null, u.id)}>Mark email verified</ActionButton> : null}
            {u.id !== admin.id ? <ActionButton size="sm" variant={u.isActive ? "destructive" : "default"} confirm={u.isActive ? "Suspend this account and sign it out everywhere?" : undefined} action={setUserActive.bind(null, u.id, !u.isActive)}>{u.isActive ? "Suspend" : "Reactivate"}</ActionButton> : null}
          </>
        }
      />
      <div className="flex items-center gap-4">
        <Avatar src={u.image} name={u.name ?? u.email} className="size-14" />
        <div className="flex flex-wrap gap-2">{!u.isActive ? <Badge variant="danger">suspended</Badge> : <Badge variant="success">active</Badge>}<Badge variant="gold">{u.role.toLowerCase().replace("_", " ")}</Badge>{u.emailVerified ? <Badge variant="outline">email verified</Badge> : <Badge variant="danger">email unverified</Badge>}</div>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Learning hours" value={((u.profile?.totalWatchSeconds ?? 0) / 3600).toFixed(1)} />
        <StatCard label="Current streak" value={u.profile?.currentStreak ?? 0} hint={`best ${u.profile?.longestStreak ?? 0}`} />
        <StatCard label="Courses" value={u.enrollments.length} hint={`${u.enrollments.filter((e) => e.completedAt).length} completed`} />
        <StatCard label="Certificates" value={u.certificates.length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-sand bg-parchment p-5">
          <h2 className="mb-3 font-display text-xl text-maroon-800">Enrolments</h2>
          <Table>
            <thead><tr><th>Course</th><th>Source</th><th className="w-40">Progress</th><th>Access</th><th /></tr></thead>
            <tbody>{u.enrollments.map((e) => {
              const active = !e.expiresAt || e.expiresAt > now;
              return <tr key={e.id}><td>{e.course.title}</td><td className="text-xs">{e.source.toLowerCase().replace("_", " ")}</td><td><Progress value={e.progressPercent} label={`${e.progressPercent}%`} /></td><td className="text-xs">{active ? (e.expiresAt ? `until ${e.expiresAt.toLocaleDateString("en-IN")}` : "lifetime") : <Badge variant="muted">expired</Badge>}</td><td>{active ? <ActionButton size="sm" variant="ghost" confirm="Revoke access to this course?" action={revokeEnrollment.bind(null, e.id)}>Revoke</ActionButton> : null}</td></tr>;
            })}</tbody>
          </Table>
          <h3 className="mb-2 mt-5 font-medium">Grant course access</h3>
          <AdminForm action={grantCourse.bind(null, u.id)} submitLabel="Grant" className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <Field label="Course" htmlFor="courseId"><Select id="courseId" name="courseId">{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
            <Field label="Expires (optional)" htmlFor="expiresAt"><Input id="expiresAt" name="expiresAt" type="date" /></Field>
          </AdminForm>
        </section>
        <div className="space-y-6">
          <section className="rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">Account</h2>
            <AdminForm action={updateUserAccount.bind(null, u.id)}>
              <Field label="Name" htmlFor="name"><Input id="name" name="name" defaultValue={u.name ?? ""} required /></Field>
              <Field label="Role" htmlFor="role" hint="Role changes sign the user out so new permissions apply."><Select id="role" name="role" defaultValue={u.role} disabled={u.id === admin.id}><option value="STUDENT">Student</option><option value="INSTRUCTOR">Instructor</option><option value="CONTENT_MANAGER">Content manager</option><option value="ADMIN">Admin</option></Select></Field>
              {u.id === admin.id ? <input type="hidden" name="role" value={u.role} /> : null}
            </AdminForm>
          </section>
          {can(admin.role, "commerce:manage") ? (
            <section className="rounded-2xl border border-sand bg-parchment p-5">
              <h2 className="mb-3 font-display text-xl text-maroon-800">Membership</h2>
              <ul className="mb-3 space-y-1 text-sm">{u.subscriptions.map((s) => <li key={s.id}>{s.plan.name} · <b>{s.status.toLowerCase()}</b> · until {s.currentPeriodEnd.toLocaleDateString("en-IN")}</li>)}{u.subscriptions.length === 0 ? <li className="text-muted">None</li> : null}</ul>
              <AdminForm action={grantMembership.bind(null, u.id)} submitLabel="Grant / extend" className="grid grid-cols-2 gap-3">
                <Field label="Plan" htmlFor="planId"><Select id="planId" name="planId">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
                <Field label="Days" htmlFor="days"><Input id="days" name="days" type="number" min={1} defaultValue={30} /></Field>
              </AdminForm>
              <h3 className="mb-1 mt-4 font-medium">Orders</h3>
              <ul className="space-y-1 text-sm">{u.orders.map((o) => <li key={o.id}><Link className="hover:underline" href={`/admin/orders?q=${o.number}`}>{o.number}</Link> · {formatPrice(o.total)} · {o.status.toLowerCase()}</li>)}{u.orders.length === 0 ? <li className="text-muted">None</li> : null}</ul>
            </section>
          ) : null}
          <section className="rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">Recent activity</h2>
            <ul className="space-y-1.5 text-sm">{recent.map((r) => <li key={r.id}><span className="text-muted">{r.lastWatchedAt.toLocaleDateString("en-IN")}</span> · {r.lesson.course.title} › {r.lesson.title} {r.completed ? <Badge variant="success">done</Badge> : null}</li>)}{recent.length === 0 ? <li className="text-muted">No activity yet.</li> : null}</ul>
          </section>
        </div>
      </div>
    </div>
  );
}
