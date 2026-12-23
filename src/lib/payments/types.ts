export type ProviderOrder = { providerOrderId: string; amount: number; currency: string };

export type CheckoutSession =
  | { provider: "razorpay"; keyId: string; providerOrderId: string; amount: number; currency: string; orderId: string; name: string; description: string; prefill: { name?: string; email?: string } }
  | { provider: "dev"; orderId: string; redirectUrl: string };

export type VerifiedPayment = {
  providerOrderId: string;
  providerPaymentId: string;
  amount?: number;
  method?: string;
  raw?: unknown;
};

export type PaymentWebhookEvent =
  | { eventId: string; type: "payment.captured" | "order.paid"; payment: VerifiedPayment }
  | { eventId: string; type: "payment.failed"; providerOrderId: string; providerPaymentId: string; reason?: string }
  | { eventId: string; type: "refund.processed"; providerPaymentId: string; amount: number }
  | { eventId: string; type: "ignored"; rawType: string };

export interface PaymentProvider {
  readonly id: "razorpay" | "dev";
  createOrder(input: { orderId: string; orderNumber: string; amount: number; currency: string }): Promise<ProviderOrder>;
  /** Verify the client-side callback (e.g. Razorpay checkout handler payload). */
  verifyCheckout(payload: Record<string, string>): Promise<VerifiedPayment>;
  /** Verify and normalise a webhook request. Throws on invalid signature. */
  parseWebhook(rawBody: string, headers: Headers): Promise<PaymentWebhookEvent>;
  /** Request a full refund. Access is revoked when the refund is confirmed (immediately or via webhook). */
  refund(providerPaymentId: string, amount: number): Promise<{ refundId: string }>;
}
