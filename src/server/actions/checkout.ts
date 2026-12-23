"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { assertUser } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/rate-limit";
import { type ActionResult, UserFacingError, toActionError } from "@/lib/actions";
import { CheckoutError, quote, startCheckout } from "@/lib/payments/checkout";
import { paymentProvider } from "@/lib/payments";
import { DevPaymentProvider } from "@/lib/payments/dev";
import { fulfilOrder, markPaymentFailed } from "@/lib/payments/fulfil";
import type { CheckoutSession } from "@/lib/payments/types";
import { audit } from "@/lib/audit";

const itemSchema = z.object({ kind: z.enum(["COURSE", "BUNDLE", "PLAN"]), id: z.string().min(1).max(40) });
const couponSchema = z.string().trim().max(40).optional().nullable();

function wrap(err: unknown) {
  if (err instanceof CheckoutError) return { ok: false as const, error: err.message };
  return toActionError(err);
}

export type QuoteView = { subtotal: number; discount: number; tax: number; total: number; currency: string; couponError: string | null; couponApplied: boolean };

export async function quoteCheckout(rawItem: unknown, rawCoupon: unknown): Promise<ActionResult<QuoteView>> {
  try {
    const user = await assertUser();
    await enforceRateLimit(`quote:${user.id}`, 30, 60);
    const item = itemSchema.parse(rawItem);
    const q = await quote(user.id, item, couponSchema.parse(rawCoupon));
    return { ok: true, data: { subtotal: q.subtotal, discount: q.discount, tax: q.tax, total: q.total, currency: q.item.currency, couponError: q.couponError, couponApplied: Boolean(q.couponId) } };
  } catch (e) {
    return wrap(e);
  }
}

export async function beginCheckout(rawItem: unknown, rawCoupon: unknown): Promise<ActionResult<CheckoutSession | { provider: "free"; orderId: string }>> {
  try {
    const user = await assertUser();
    await enforceRateLimit(`checkout:${user.id}`, 10, 60);
    if (!user.emailVerified) throw new UserFacingError("Please verify your email address before purchasing.");
    const session = await startCheckout(user, itemSchema.parse(rawItem), couponSchema.parse(rawCoupon));
    await audit(user.id, "checkout.start", "Order", session.orderId);
    return { ok: true, data: session };
  } catch (e) {
    return wrap(e);
  }
}

/**
 * Called by the Razorpay Checkout success handler. The signature is verified on the server; the
 * webhook remains the source of truth and fulfils the order too if this call never arrives.
 */
export async function confirmRazorpayPayment(payload: Record<string, string>): Promise<ActionResult<{ orderId: string }>> {
  try {
    const user = await assertUser();
    const clean = z.object({ razorpay_order_id: z.string().max(80), razorpay_payment_id: z.string().max(80), razorpay_signature: z.string().max(200) }).parse(payload);
    const verified = await paymentProvider("razorpay").verifyCheckout(clean);
    const order = await db.order.findUnique({ where: { providerOrderId: verified.providerOrderId } });
    if (!order || order.userId !== user.id) throw new UserFacingError("Order not found.");
    await fulfilOrder(order.id, { provider: "razorpay", providerPaymentId: verified.providerPaymentId, method: "razorpay-checkout" });
    return { ok: true, data: { orderId: order.id } };
  } catch (e) {
    if (e instanceof Error && /signature/i.test(e.message)) return { ok: false, error: "We could not verify this payment. If money was deducted it will be confirmed automatically or refunded." };
    return wrap(e);
  }
}

/** Development simulator — completes or fails an order without a real gateway. Refused in production. */
export async function completeDevPayment(orderId: string, outcome: "success" | "failure"): Promise<ActionResult<{ orderId: string }>> {
  try {
    if (process.env.NODE_ENV === "production" || env().PAYMENT_PROVIDER !== "dev") throw new UserFacingError("The payment simulator is disabled.");
    const user = await assertUser();
    const order = await db.order.findUnique({ where: { id: String(orderId) } });
    if (!order || order.userId !== user.id || !order.providerOrderId) throw new UserFacingError("Order not found.");
    if (order.status !== "PENDING" && order.status !== "FAILED") throw new UserFacingError("This order is already " + order.status.toLowerCase() + ".");
    const paymentId = `dev_pay_${crypto.randomUUID()}`;
    if (outcome === "failure") {
      await markPaymentFailed(order.providerOrderId, paymentId, "Simulated failure");
      return { ok: true, data: { orderId: order.id } };
    }
    // Exercise the same verify-then-fulfil path a real provider uses.
    const verified = await new DevPaymentProvider().verifyCheckout({ providerOrderId: order.providerOrderId, providerPaymentId: paymentId, signature: DevPaymentProvider.sign(order.providerOrderId, paymentId) });
    await fulfilOrder(order.id, { provider: "dev", providerPaymentId: verified.providerPaymentId, amount: order.total, method: verified.method });
    return { ok: true, data: { orderId: order.id } };
  } catch (e) {
    return wrap(e);
  }
}
