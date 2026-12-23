"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { beginCheckout, confirmRazorpayPayment, quoteCheckout, type QuoteView } from "@/server/actions/checkout";
import { formatPrice } from "@/lib/utils";

type Item = { kind: "COURSE" | "BUNDLE" | "PLAN"; id: string };

type RazorpayHandlerResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open(): void; on(evt: string, cb: (r: { error?: { description?: string } }) => void): void };
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

export function CheckoutPanel({ item, initial, needsVerification }: { item: Item; initial: QuoteView; needsVerification: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [paying, setPaying] = useState(false);

  const applyCoupon = (value: string | null) =>
    start(async () => {
      const r = await quoteCheckout(item, value);
      if (!r.ok) return void toast.error(r.error);
      setQ(r.data!);
      if (value && r.data!.couponError) {
        setCouponMsg(r.data!.couponError);
        setApplied(null);
      } else {
        setCouponMsg(null);
        setApplied(value && r.data!.couponApplied ? value.toUpperCase() : null);
      }
    });

  const pay = async () => {
    setPaying(true);
    try {
      const r = await beginCheckout(item, applied);
      if (!r.ok) throw new Error(r.error);
      const s = r.data!;
      if (s.provider === "free") return router.push(`/checkout/success/${s.orderId}`);
      if (s.provider === "dev") return router.push(s.redirectUrl);
      await loadRazorpay();
      const rz = new window.Razorpay!({
        key: s.keyId,
        order_id: s.providerOrderId,
        amount: s.amount,
        currency: s.currency,
        name: s.name,
        description: s.description,
        prefill: s.prefill,
        theme: { color: "#c2410c" },
        handler: async (resp: RazorpayHandlerResponse) => {
          const c = await confirmRazorpayPayment(resp);
          if (c.ok) router.push(`/checkout/success/${c.data!.orderId}`);
          else {
            toast.error(c.error);
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rz.on("payment.failed", (resp) => toast.error(resp.error?.description ?? "Payment failed. You have not been charged."));
      rz.open();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start payment.");
      setPaying(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        {applied ? (
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <span className="flex items-center gap-2"><Tag className="size-4" />Coupon <b>{applied}</b> applied</span>
            <button type="button" aria-label="Remove coupon" onClick={() => applyCoupon(null)} className="rounded p-1 hover:bg-emerald-100"><X className="size-4" /></button>
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) applyCoupon(code.trim()); }}>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" maxLength={40} className="uppercase" />
            <Button type="submit" variant="outline" disabled={pending || !code.trim()}>{pending ? <Loader2 className="animate-spin" /> : "Apply"}</Button>
          </form>
        )}
        {couponMsg ? <p className="mt-1.5 text-sm text-red-700">{couponMsg}</p> : null}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPrice(q.subtotal, q.currency)}</dd></div>
        {q.discount > 0 ? <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{formatPrice(q.discount, q.currency)}</dd></div> : null}
        {q.tax > 0 ? <div className="flex justify-between"><dt className="text-muted">GST</dt><dd>{formatPrice(q.tax, q.currency)}</dd></div> : null}
        <div className="flex justify-between border-t border-sand pt-3 font-display text-2xl text-maroon-800"><dt>Total</dt><dd>{formatPrice(q.total, q.currency)}</dd></div>
      </dl>
      {needsVerification ? (
        <p className="rounded-lg bg-saffron-50 p-3 text-sm text-saffron-800">Please verify your email address before purchasing. Check your inbox for the verification link.</p>
      ) : (
        <Button size="lg" className="w-full" onClick={pay} disabled={paying || pending}>
          {paying ? <Loader2 className="animate-spin" /> : <Lock />}
          {q.total === 0 ? "Complete enrolment" : `Pay ${formatPrice(q.total, q.currency)}`}
        </Button>
      )}
      <p className="text-center text-xs text-muted">Payments are processed securely by our payment partner. We never see or store your card details.</p>
    </div>
  );
}
