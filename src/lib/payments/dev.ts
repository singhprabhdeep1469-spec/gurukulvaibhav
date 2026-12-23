import { randomUUID } from "crypto";
import { signPayload, verifySignature } from "@/lib/storage";
import type { PaymentProvider, PaymentWebhookEvent, ProviderOrder, VerifiedPayment } from "./types";

/**
 * Development-only payment simulator. Lets you exercise the complete purchase flow without Razorpay keys.
 * Refused in production by env validation.
 */
export class DevPaymentProvider implements PaymentProvider {
  readonly id = "dev" as const;

  async createOrder(): Promise<ProviderOrder & { amount: number }> {
    return { providerOrderId: `dev_order_${randomUUID()}`, amount: 0, currency: "INR" };
  }

  /** Signed token proving the simulated checkout page was used by the server. */
  static sign(providerOrderId: string, paymentId: string) {
    return signPayload(`devpay:${providerOrderId}:${paymentId}`);
  }

  async verifyCheckout(payload: Record<string, string>): Promise<VerifiedPayment> {
    if (process.env.NODE_ENV === "production") throw new Error("Dev payments are disabled in production");
    const { providerOrderId, providerPaymentId, signature } = payload;
    if (!providerOrderId || !providerPaymentId || !signature || !verifySignature(`devpay:${providerOrderId}:${providerPaymentId}`, signature)) {
      throw new Error("Invalid dev payment signature");
    }
    return { providerOrderId, providerPaymentId, method: "dev-simulator" };
  }

  async refund(providerPaymentId: string) {
    if (process.env.NODE_ENV === "production") throw new Error("Dev payments are disabled in production");
    return { refundId: `dev_refund_${providerPaymentId}` };
  }

  async parseWebhook(): Promise<PaymentWebhookEvent> {
    throw new Error("Dev provider has no webhooks");
  }
}
