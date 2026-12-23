import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuccessPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const user = await requireUser(`/checkout/success/${orderId}`);
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: { include: { course: { select: { slug: true } } } } } });
  if (!order || order.userId !== user.id) notFound();
  const paid = order.status === "PAID";
  const course = order.items.find((i) => i.course)?.course;
  return (
    <div className="container-page max-w-2xl py-20">
      <Card>
        <CardContent className="space-y-5 p-10 text-center">
          {paid ? <CheckCircle2 className="mx-auto size-14 text-emerald-600" /> : <Clock className="mx-auto size-14 text-saffron-600" />}
          <h1 className="font-display text-4xl text-maroon-800">{paid ? "Dhanyavādaḥ — you're enrolled" : "Confirming your payment"}</h1>
          <p className="text-muted">
            {paid
              ? `Order ${order.number} for ${formatPrice(order.total, order.currency)} is confirmed. A receipt has been emailed to you.`
              : order.status === "FAILED" ? "This payment did not go through. You have not been charged." : "We are waiting for confirmation from the payment provider. This usually takes a few seconds — refresh this page shortly."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {paid && course ? <Button asChild><Link href={`/courses/${course.slug}`}>Start learning</Link></Button> : null}
            {paid && !course ? <Button asChild><Link href="/my-learning">Go to my learning</Link></Button> : null}
            {!paid ? <Button asChild><Link href={`/checkout/success/${order.id}`}>Refresh</Link></Button> : null}
            <Button asChild variant="outline"><Link href="/account/billing">View billing</Link></Button>
            {paid ? <Button asChild variant="ghost"><a href={`/api/invoices/${order.id}`}>Download invoice</a></Button> : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
