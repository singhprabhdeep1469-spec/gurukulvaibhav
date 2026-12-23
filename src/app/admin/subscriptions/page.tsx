import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox, StatCard } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { Pager } from "@/components/admin/pager";
import { Badge, Table } from "@/components/ui/misc";
import { endSubscription, extendSubscription } from "@/server/actions/admin/people";

export const metadata = { title: "Subscriptions" };
const PAGE = 50;

export default async function SubscriptionsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string }> }) {
  await requirePermissionPage("commerce:manage");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const now = new Date();
  const activeWhere: Prisma.SubscriptionWhereInput = { status: { in: ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] }, currentPeriodEnd: { gt: now } };
  const where: Prisma.SubscriptionWhereInput = {
    ...(sp.q ? { user: { OR: [{ email: { contains: sp.q, mode: "insensitive" } }, { name: { contains: sp.q, mode: "insensitive" } }] } } : {}),
    ...(sp.filter === "active" ? activeWhere : sp.filter === "trial" ? { ...activeWhere, status: "TRIALING" } : sp.filter === "ending" ? { ...activeWhere, cancelAtPeriodEnd: true } : sp.filter === "expired" ? { OR: [{ status: "EXPIRED" }, { currentPeriodEnd: { lte: now } }] } : {}),
  };
  const [subs, total, active, trialing] = await Promise.all([
    db.subscription.findMany({ where, orderBy: { currentPeriodEnd: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { plan: { select: { name: true } }, user: { select: { id: true, name: true, email: true } } } }),
    db.subscription.count({ where }),
    db.subscription.count({ where: activeWhere }),
    db.subscription.count({ where: { ...activeWhere, status: "TRIALING" } }),
  ]);
  return (
    <div className="space-y-6">
      <AdminHeader title="Subscriptions" description="Prepaid memberships: each payment extends access by one billing period." />
      <div className="grid gap-4 sm:grid-cols-2"><StatCard label="Active members" value={active} /><StatCard label="On free trial" value={trialing} /></div>
      <SearchBox defaultValue={sp.q} placeholder="Member name or email">
        <select name="filter" defaultValue={sp.filter ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All</option><option value="active">Active</option><option value="trial">Trialing</option><option value="ending">Cancelling at period end</option><option value="expired">Expired</option></select>
      </SearchBox>
      <Table>
        <thead><tr><th>Member</th><th>Plan</th><th>Status</th><th>Access until</th><th>Extend</th><th /></tr></thead>
        <tbody>
          {subs.map((s) => {
            const live = s.currentPeriodEnd > now && s.status !== "EXPIRED";
            return (
              <tr key={s.id}>
                <td><Link className="hover:underline" href={`/admin/students/${s.user.id}`}>{s.user.name ?? s.user.email}</Link><div className="text-xs text-muted">{s.user.email}</div></td>
                <td>{s.plan.name}<div className="text-xs text-muted">via {s.provider}</div></td>
                <td><Badge variant={live ? (s.cancelAtPeriodEnd ? "outline" : "success") : "muted"}>{live ? (s.cancelAtPeriodEnd ? "ends at period end" : s.status.toLowerCase()) : "expired"}</Badge></td>
                <td className="whitespace-nowrap">{s.currentPeriodEnd.toLocaleDateString("en-IN", { dateStyle: "medium" })}</td>
                <td>
                  <AdminForm action={extendSubscription.bind(null, s.id)} submitLabel="Extend" compact className="flex items-center gap-2 space-y-0">
                    <select name="mode" aria-label="Extend by" className="h-8 rounded-lg border border-sand bg-white/70 px-2 text-xs"><option value="WEEK">+1 week</option><option value="MONTH">+1 month</option><option value="YEAR">+1 year</option></select>
                  </AdminForm>
                </td>
                <td className="whitespace-nowrap">{live ? <><ActionButton size="sm" variant="ghost" confirm="Stop renewal at the end of the current period?" action={endSubscription.bind(null, s.id, false)}>Cancel</ActionButton><ActionButton size="sm" variant="ghost" confirm="End this membership immediately?" action={endSubscription.bind(null, s.id, true)}>End now</ActionButton></> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <Pager page={page} pageSize={PAGE} total={total} query={sp} />
    </div>
  );
}
