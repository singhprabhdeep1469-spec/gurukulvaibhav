"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions";

/** Runs a bound server action (e.g. delete, reorder) with optional confirmation. */
export function ActionButton({ action, confirm: confirmText, children, successMessage, ...props }: Omit<ButtonProps, "onClick" | "action"> & { action: () => Promise<ActionResult<unknown>>; confirm?: string; successMessage?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending || props.disabled}
      {...props}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        start(async () => {
          const r = await action();
          if (r.ok) {
            if (successMessage || r.message) toast.success(successMessage ?? r.message);
            const data = r.data as { redirect?: string } | undefined;
            if (data?.redirect) router.push(data.redirect);
            else router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      {children}
    </Button>
  );
}
