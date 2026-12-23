import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { getActiveSubscription } from "@/lib/access";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Table } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { CancelSubscriptionButton, StartTrialButton } from "@/components/student/billing-actions";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Subscription & billing" };

const STATUS_VARIANT = { PAID: "success", PENDING: "muted", FAILED: "danger", REFUNDED: "outline", CANCELED: "outline" } as const;

export default async function BillingPage() {
  const user = await requireUser("/account/billing");
  const [sub, orders, everSubscribed, trialPlan] = await Promise.all([
    getActiveSubscription(user.id),
    db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { items: true, invoice: true }, take: 50 }),
    db.subscription.count({ where: { userId: user.id } }),
    db.plan.findFirst({ where: { isActive: true, trialDays: { gt: 0 } }, orderBy: { sortOrder: "asc" } }),
  ]);
  const daysLeft = sub ? Math.max(0, Math.ceil((sub.currentPeriodEnd.getTime() - Date.now()) / 86400_000)) : 0;
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Subscription & billing</h1>
      <Card>
        <CardHeader><CardTitle>Membership</CardTitle></CardHeader>
        <CardContent>
          {sub ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 font-display text-2xl text-maroon-800">{sub.plan.name} <Badge variant={sub.status === "TRIALING" ? "gold" : sub.cancelAtPeriodEnd ? "outline" : "success"}>{sub.status === "TRIALING" ? "Free trial" : sub.cancelAtPeriodEnd ? "Ends at period end" : "Active"}</Badge></p>
                <p className="mt-1 text-sm text-muted">{sub.cancelAtPeriodEnd || sub.status === "TRIALING" ? "Access until" : "Renews / valid until"} <b>{sub.currentPeriodEnd.toLocaleDateString("en-IN", { dateStyle: "long" })}</b> ({daysLeft} days)</p>
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline"><Link href={`/checkout?plan=${sub.planId}`}>{sub.status === "TRIALING" ? "Upgrade to paid" : "Extend / renew"}</Link></Button>
                {sub.status !== "TRIALING" ? <CancelSubscriptionButton canceled={sub.cancelAtPeriodEnd} /> : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted">You do not have an active membership.</p>
              <div className="flex gap-2">
                {!everSubscribed && trialPlan ? <StartTrialButton planId={trialPlan.id} days={trialPlan.trialDays} /> : null}
                <Button asChild><Link href="/pricing">View plans</Link></Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Payment history</CardTitle></CardHeader>
        <CardContent>
          {orders.length === 0 ? <p className="text-sm text-muted">No payments yet.</p> : (
            <Table>
              <thead><tr><th>Date</th><th>Order</th><th>Items</th><th>Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="whitespace-nowrap">{o.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}</td>
                    <td className="font-mono text-xs">{o.number}</td>
                    <td>{o.items.map((i) => i.title).join(", ")}</td>
                    <td className="whitespace-nowrap">{formatPrice(o.total, o.currency)}</td>
                    <td><Badge variant={STATUS_VARIANT[o.status]}>{o.status.toLowerCase()}</Badge></td>
                    <td>{o.invoice ? <a className="inline-flex items-center gap-1 text-saffron-700 hover:underline" href={`/api/invoices/${o.id}`}><Download className="size-3.5" />Invoice</a> : null}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
