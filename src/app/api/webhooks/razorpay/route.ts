import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { paymentProvider } from "@/lib/payments";
import { fulfilOrder, markPaymentFailed, markRefunded } from "@/lib/payments/fulfil";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Razorpay webhook — the source of truth for payments. Signature is verified against the raw body,
 * events are recorded once (provider + event id) and processing is idempotent.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  let evt;
  try {
    evt = await paymentProvider("razorpay").parseWebhook(raw, req.headers);
  } catch (e) {
    console.warn("[razorpay-webhook] rejected:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  let record;
  try {
    record = await db.webhookEvent.create({ data: { provider: "razorpay", eventId: evt.eventId, type: evt.type, payload: JSON.parse(raw) as Prisma.InputJsonValue } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await db.webhookEvent.findUnique({ where: { provider_eventId: { provider: "razorpay", eventId: evt.eventId } } });
      if (existing?.processedAt) return NextResponse.json({ ok: true, duplicate: true });
      record = existing!; // earlier attempt failed — process again
    } else throw e;
  }

  try {
    switch (evt.type) {
      case "payment.captured":
      case "order.paid": {
        const order = await db.order.findUnique({ where: { providerOrderId: evt.payment.providerOrderId } });
        if (!order) throw new Error(`Unknown order ${evt.payment.providerOrderId}`);
        await fulfilOrder(order.id, { provider: "razorpay", providerPaymentId: evt.payment.providerPaymentId, amount: evt.payment.amount, method: evt.payment.method, raw: evt.payment.raw });
        break;
      }
      case "payment.failed":
        await markPaymentFailed(evt.providerOrderId, evt.providerPaymentId, evt.reason);
        break;
      case "refund.processed":
        await markRefunded(evt.providerPaymentId);
        break;
      default:
        break;
    }
    await db.webhookEvent.update({ where: { id: record.id }, data: { processedAt: new Date(), error: null } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[razorpay-webhook] processing failed", message);
    await db.webhookEvent.update({ where: { id: record.id }, data: { error: message.slice(0, 1000) } });
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // Razorpay retries
  }
}
