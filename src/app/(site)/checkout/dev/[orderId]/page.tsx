import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/auth/guards";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { DevPayButtons } from "@/components/checkout/dev-pay";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Payment simulator", robots: { index: false } };

export default async function DevCheckoutPage({ params }: { params: Promise<{ orderId: string }> }) {
  if (process.env.NODE_ENV === "production" || env().PAYMENT_PROVIDER !== "dev") notFound();
  const { orderId } = await params;
  const user = await requireUser(`/checkout/dev/${orderId}`);
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || order.userId !== user.id) notFound();
  return (
    <div className="container-page max-w-2xl py-16">
      <Card>
        <CardContent className="space-y-5 p-8">
          <div className="flex items-center gap-3 text-saffron-800"><FlaskConical className="size-6" /><h1 className="font-display text-3xl">Development payment simulator</h1></div>
          <p className="text-sm text-muted">PAYMENT_PROVIDER is set to <code>dev</code>, so no real gateway is contacted. Set Razorpay keys and <code>PAYMENT_PROVIDER=razorpay</code> to take real payments. This page does not exist in production.</p>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-cream p-4 text-sm">
            <dt className="text-muted">Order</dt><dd className="font-mono">{order.number}</dd>
            <dt className="text-muted">Items</dt><dd>{order.items.map((i) => i.title).join(", ")}</dd>
            <dt className="text-muted">Amount</dt><dd className="font-semibold">{formatPrice(order.total, order.currency)}</dd>
            <dt className="text-muted">Status</dt><dd><Badge>{order.status.toLowerCase()}</Badge></dd>
          </dl>
          {order.status === "PENDING" || order.status === "FAILED" ? <DevPayButtons orderId={order.id} /> : <p className="text-sm">This order is already {order.status.toLowerCase()}.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
