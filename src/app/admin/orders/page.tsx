import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox, StatCard } from "@/components/admin/admin-header";
import { ActionButton } from "@/components/admin/action-button";
import { Pager } from "@/components/admin/pager";
import { Badge, Table } from "@/components/ui/misc";
import { refundOrder } from "@/server/actions/admin/commerce";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Orders & payments" };
const PAGE = 50;
const STATUS = { PAID: "success", PENDING: "muted", FAILED: "danger", REFUNDED: "outline", CANCELED: "outline" } as const;

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requirePermissionPage("commerce:manage");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.OrderWhereInput = {
    ...(sp.q ? { OR: [{ number: { contains: sp.q, mode: "insensitive" } }, { user: { email: { contains: sp.q, mode: "insensitive" } } }, { providerOrderId: sp.q }] } : {}),
    ...(sp.status && sp.status in STATUS ? { status: sp.status as keyof typeof STATUS } : {}),
  };
  const [orders, total, paid, refunded, failed] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { id: true, name: true, email: true } }, items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 }, invoice: true, coupon: { select: { code: true } } } }),
    db.order.count({ where }),
    db.order.aggregate({ where: { status: "PAID" }, _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: { status: "REFUNDED" }, _sum: { total: true }, _count: true }),
    db.order.count({ where: { status: "FAILED" } }),
  ]);
  return (
    <div className="space-y-6">
      <AdminHeader title="Orders & payments" description="Payments are confirmed by provider webhooks; card details never touch this server." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Paid revenue" value={formatPrice(paid._sum.total ?? 0)} hint={`${paid._count} orders`} />
        <StatCard label="Refunded" value={formatPrice(refunded._sum.total ?? 0)} hint={`${refunded._count} orders`} />
        <StatCard label="Failed payments" value={failed} />
      </div>
      <SearchBox defaultValue={sp.q} placeholder="Order number, email or provider order id">
        <select name="status" defaultValue={sp.status ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All statuses</option>{Object.keys(STATUS).map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}</select>
      </SearchBox>
      <Table>
        <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th /></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><span className="font-mono text-xs">{o.number}</span><div className="text-xs text-muted">{o.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</div></td>
              <td><Link className="hover:underline" href={`/admin/students/${o.user.id}`}>{o.user.name ?? o.user.email}</Link></td>
              <td>{o.items.map((i) => i.title).join(", ")}{o.coupon ? <div className="text-xs text-muted">coupon {o.coupon.code} (−{formatPrice(o.discount)})</div> : null}</td>
              <td className="whitespace-nowrap">{formatPrice(o.total)}</td>
              <td className="text-xs">{o.provider}{o.payments[0] ? <div className="font-mono text-muted">{o.payments[0].providerPaymentId.slice(0, 22)}</div> : null}{o.payments[0]?.errorReason ? <div className="text-red-700">{o.payments[0].errorReason}</div> : null}</td>
              <td><Badge variant={STATUS[o.status]}>{o.status.toLowerCase()}</Badge></td>
              <td className="whitespace-nowrap">
                {o.invoice ? <a className="mr-2 text-xs text-saffron-700 hover:underline" href={`/api/invoices/${o.id}`}>Invoice</a> : null}
                {o.status === "PAID" ? <ActionButton size="sm" variant="ghost" confirm={`Refund ${formatPrice(o.total)} to ${o.user.email} and remove the access it bought?`} action={refundOrder.bind(null, o.id)}>Refund</ActionButton> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pager page={page} pageSize={PAGE} total={total} query={sp} />
    </div>
  );
}
