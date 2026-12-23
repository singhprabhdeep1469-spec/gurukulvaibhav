"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { completeDevPayment } from "@/server/actions/checkout";

export function DevPayButtons({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (outcome: "success" | "failure") =>
    start(async () => {
      const r = await completeDevPayment(orderId, outcome);
      if (!r.ok) return void toast.error(r.error);
      if (outcome === "success") router.push(`/checkout/success/${orderId}`);
      else {
        toast.error("Simulated payment failure recorded.");
        router.refresh();
      }
    });
  return (
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => run("success")} disabled={pending}>Simulate successful payment</Button>
      <Button variant="outline" onClick={() => run("failure")} disabled={pending}>Simulate failure</Button>
    </div>
  );
}
