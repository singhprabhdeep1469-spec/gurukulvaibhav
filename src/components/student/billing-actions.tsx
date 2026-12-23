"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setSubscriptionCancel, startTrialAction } from "@/server/actions/student";

export function CancelSubscriptionButton({ canceled }: { canceled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={canceled ? "default" : "outline"}
      disabled={pending}
      onClick={() => {
        if (!canceled && !confirm("Cancel renewal? You keep access until the end of the current period.")) return;
        start(async () => {
          const r = await setSubscriptionCancel(!canceled);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        });
      }}
    >
      {canceled ? "Resume membership" : "Cancel renewal"}
    </Button>
  );
}

export function StartTrialButton({ planId, days }: { planId: string; days: number }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="gold" disabled={pending} onClick={() => start(async () => { const r = await startTrialAction(planId); if (r.ok) toast.success(r.message); else toast.error(r.error); })}>
      Start {days}-day free trial
    </Button>
  );
}
