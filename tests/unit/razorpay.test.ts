import { describe, expect, it } from "vitest";
import { hmacHex, RazorpayProvider, safeEqualHex } from "@/lib/payments/razorpay";

const provider = new RazorpayProvider();
const body = JSON.stringify({
  event: "payment.captured",
  payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 199920, method: "upi" } } },
});
const headers = (sig: string, id = "evt_1") => new Headers({ "x-razorpay-signature": sig, "x-razorpay-event-id": id });

describe("Razorpay signatures", () => {
  it("compares hex safely", () => {
    expect(safeEqualHex("abcd", "abcd")).toBe(true);
    expect(safeEqualHex("abcd", "abce")).toBe(false);
    expect(safeEqualHex("abcd", "abc")).toBe(false);
  });

  it("verifies the checkout signature over order_id|payment_id", async () => {
    const sig = hmacHex("rzp_test_secret", "order_1|pay_1");
    await expect(provider.verifyCheckout({ razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: sig }))
      .resolves.toEqual({ providerOrderId: "order_1", providerPaymentId: "pay_1" });
    await expect(provider.verifyCheckout({ razorpay_order_id: "order_2", razorpay_payment_id: "pay_1", razorpay_signature: sig }))
      .rejects.toThrow(/mismatch/);
    await expect(provider.verifyCheckout({ razorpay_order_id: "order_1", razorpay_payment_id: "pay_1" })).rejects.toThrow(/Missing/);
  });

  it("accepts a correctly signed webhook and parses it", async () => {
    const evt = await provider.parseWebhook(body, headers(hmacHex("whsec_test_123", body)));
    expect(evt).toMatchObject({ eventId: "evt_1", type: "payment.captured", payment: { providerOrderId: "order_1", providerPaymentId: "pay_1", amount: 199920 } });
  });

  it("rejects a tampered or unsigned webhook", async () => {
    const sig = hmacHex("whsec_test_123", body);
    await expect(provider.parseWebhook(body.replace("199920", "1"), headers(sig))).rejects.toThrow(/signature/);
    await expect(provider.parseWebhook(body, headers(""))).rejects.toThrow(/signature/);
    await expect(provider.parseWebhook(body, headers(hmacHex("wrong", body)))).rejects.toThrow(/signature/);
  });

  it("maps refunds and ignores unknown events", async () => {
    const refund = JSON.stringify({ event: "refund.processed", payload: { refund: { entity: { payment_id: "pay_1", amount: 500 } } } });
    expect(await provider.parseWebhook(refund, headers(hmacHex("whsec_test_123", refund)))).toMatchObject({ type: "refund.processed", providerPaymentId: "pay_1", amount: 500 });
    const other = JSON.stringify({ event: "invoice.paid", payload: {} });
    expect(await provider.parseWebhook(other, headers(hmacHex("whsec_test_123", other)))).toMatchObject({ type: "ignored" });
  });
});
