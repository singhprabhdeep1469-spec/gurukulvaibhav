import "server-only";
import { env } from "@/lib/env";
import { DevPaymentProvider } from "./dev";
import { RazorpayProvider } from "./razorpay";
import type { PaymentProvider } from "./types";

export function paymentProvider(id?: string): PaymentProvider {
  const which = id ?? env().PAYMENT_PROVIDER;
  if (which === "razorpay") return new RazorpayProvider();
  if (which === "dev") return new DevPaymentProvider();
  if (which === "off") throw new Error("Payments are not connected");
  throw new Error(`Unknown payment provider: ${which}`);
}
