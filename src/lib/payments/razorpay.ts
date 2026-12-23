import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/lib/env";
import type { PaymentProvider, PaymentWebhookEvent, ProviderOrder, VerifiedPayment } from "./types";

const API = "https://api.razorpay.com/v1";

export function hmacHex(secret: string, data: string) {
  return createHmac("sha256", secret).update(data).digest("hex");
}
export function safeEqualHex(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Razorpay — card/UPI data is collected by Razorpay Checkout; we only ever see ids and signatures. */
export class RazorpayProvider implements PaymentProvider {
  readonly id = "razorpay" as const;

  private creds() {
    const e = env();
    if (!e.RAZORPAY_KEY_ID || !e.RAZORPAY_KEY_SECRET) throw new Error("Razorpay is not configured");
    return { keyId: e.RAZORPAY_KEY_ID, secret: e.RAZORPAY_KEY_SECRET };
  }

  async createOrder(input: { orderId: string; orderNumber: string; amount: number; currency: string }): Promise<ProviderOrder> {
    const { keyId, secret } = this.creds();
    const res = await fetch(`${API}/orders`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${keyId}:${secret}`).toString("base64"), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: input.amount, currency: input.currency, receipt: input.orderNumber, notes: { orderId: input.orderId } }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Razorpay order creation failed (${res.status})`);
    const json = (await res.json()) as { id: string; amount: number; currency: string };
    return { providerOrderId: json.id, amount: json.amount, currency: json.currency };
  }

  async verifyCheckout(payload: Record<string, string>): Promise<VerifiedPayment> {
    const { secret } = this.creds();
    const orderId = payload.razorpay_order_id;
    const paymentId = payload.razorpay_payment_id;
    const signature = payload.razorpay_signature;
    if (!orderId || !paymentId || !signature) throw new Error("Missing payment fields");
    if (!safeEqualHex(hmacHex(secret, `${orderId}|${paymentId}`), signature)) throw new Error("Payment signature mismatch");
    return { providerOrderId: orderId, providerPaymentId: paymentId };
  }

  async refund(providerPaymentId: string, amount: number) {
    const { keyId, secret } = this.creds();
    const res = await fetch(`${API}/payments/${encodeURIComponent(providerPaymentId)}/refund`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${keyId}:${secret}`).toString("base64"), "Content-Type": "application/json" },
      body: JSON.stringify({ amount }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Razorpay refund failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const json = (await res.json()) as { id: string };
    return { refundId: json.id };
  }

  async parseWebhook(rawBody: string, headers: Headers): Promise<PaymentWebhookEvent> {
    const secret = env().RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new Error("RAZORPAY_WEBHOOK_SECRET not configured");
    const signature = headers.get("x-razorpay-signature") ?? "";
    if (!safeEqualHex(hmacHex(secret, rawBody), signature)) throw new Error("Invalid webhook signature");
    const evt = JSON.parse(rawBody) as {
      event: string;
      payload: { payment?: { entity: { id: string; order_id: string; amount: number; method?: string; error_description?: string } }; refund?: { entity: { payment_id: string; amount: number } } };
    };
    const eventId = headers.get("x-razorpay-event-id") ?? hmacHex("id", rawBody);
    const p = evt.payload.payment?.entity;
    switch (evt.event) {
      case "payment.captured":
      case "order.paid":
        if (!p) return { eventId, type: "ignored", rawType: evt.event };
        return { eventId, type: evt.event, payment: { providerOrderId: p.order_id, providerPaymentId: p.id, amount: p.amount, method: p.method, raw: p } };
      case "payment.failed":
        if (!p) return { eventId, type: "ignored", rawType: evt.event };
        return { eventId, type: "payment.failed", providerOrderId: p.order_id, providerPaymentId: p.id, reason: p.error_description };
      case "refund.processed": {
        const r = evt.payload.refund?.entity;
        if (!r) return { eventId, type: "ignored", rawType: evt.event };
        return { eventId, type: "refund.processed", providerPaymentId: r.payment_id, amount: r.amount };
      }
      default:
        return { eventId, type: "ignored", rawType: evt.event };
    }
  }
}
