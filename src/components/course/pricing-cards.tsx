import Link from "next/link";
import { Check } from "lucide-react";
import type { Plan } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { cn, formatPrice } from "@/lib/utils";

export function PricingCards({ plans, paymentsOpen }: { plans: Plan[]; paymentsOpen: boolean }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
      <div className="flex flex-col rounded-2xl border border-sand bg-parchment p-7">
        <h3 className="font-display text-2xl text-maroon-800">Free</h3>
        <p className="mt-1 text-sm text-muted">Start your journey today.</p>
        <p className="mt-5 font-display text-4xl text-charcoal">₹0</p>
        <ul className="mt-6 space-y-2.5 text-sm">
          {["All free courses", "Preview lessons of every course", "Progress tracking, notes & bookmarks", "Scripture library"].map((f) => (
            <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-700" />{f}</li>
          ))}
        </ul>
        <Button asChild variant="outline" className="mt-auto translate-y-0 pt-0" style={{ marginTop: "2rem" }}><Link href="/register">Create free account</Link></Button>
      </div>
      {plans.map((p) => (
        <div key={p.id} className={cn("relative flex flex-col rounded-2xl border p-7", p.isHighlighted ? "border-gold-400 bg-maroon-800 text-ivory shadow-[0_24px_60px_-30px_rgba(61,15,16,0.8)]" : "border-sand bg-parchment")}>
          {p.isHighlighted ? <Badge variant="gold" className="absolute -top-3 left-7 bg-gold-400 text-maroon-900">Best value</Badge> : null}
          <h3 className={cn("font-display text-2xl", p.isHighlighted ? "text-gold-300" : "text-maroon-800")}>{p.name}</h3>
          <p className={cn("mt-1 text-sm", p.isHighlighted ? "text-ivory/70" : "text-muted")}>{p.description}</p>
          <p className="mt-5 flex items-baseline gap-2">
            <span className="font-display text-4xl">{formatPrice(p.price, p.currency)}</span>
            <span className={cn("text-sm", p.isHighlighted ? "text-ivory/60" : "text-muted")}>/ {p.interval === "YEAR" ? "year" : "month"}</span>
          </p>
          {p.compareAtPrice ? <p className={cn("text-xs line-through", p.isHighlighted ? "text-ivory/50" : "text-muted")}>{formatPrice(p.compareAtPrice, p.currency)}</p> : null}
          {p.trialDays > 0 ? <p className={cn("mt-1 text-xs font-medium", p.isHighlighted ? "text-gold-300" : "text-saffron-700")}>{p.trialDays}-day free trial for new members</p> : null}
          <ul className="mt-6 space-y-2.5 text-sm">
            {p.features.map((f) => (
              <li key={f} className="flex gap-2"><Check className={cn("mt-0.5 size-4 shrink-0", p.isHighlighted ? "text-gold-300" : "text-emerald-700")} />{f}</li>
            ))}
          </ul>
          {paymentsOpen ? (
            <Button asChild variant={p.isHighlighted ? "gold" : "default"} className="mt-8"><Link href={`/checkout?plan=${p.id}`}>Choose {p.name}</Link></Button>
          ) : (
            <Button variant={p.isHighlighted ? "gold" : "default"} className="mt-8" disabled>Opens soon</Button>
          )}
        </div>
      ))}
    </div>
  );
}
