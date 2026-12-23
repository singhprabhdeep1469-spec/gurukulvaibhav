"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Result = ActionResult<{ redirect?: string } | undefined | unknown>;

/** Generic admin form: posts to a server action, shows field errors, toasts, optional redirect. */
export function AdminForm({
  action,
  children,
  submitLabel = "Save",
  className,
  resetOnSuccess,
  footer,
  compact,
}: {
  action: (prev: Result, fd: FormData) => Promise<Result>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  footer?: React.ReactNode;
  compact?: boolean;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(action, { ok: true } as Result);
  const seen = useRef(state);
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      const data = state.data as { redirect?: string } | undefined;
      if (data?.redirect) router.push(data.redirect);
      else router.refresh();
      if (resetOnSuccess) ref.current?.reset();
    } else toast.error(state.error);
  }, [state, router, resetOnSuccess]);
  const fieldErrors = !state.ok ? state.fieldErrors : undefined;
  return (
    <form ref={ref} action={formAction} className={cn("space-y-4", className)}>
      {children}
      {fieldErrors && Object.keys(fieldErrors).length ? (
        <ul className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {Object.entries(fieldErrors).map(([k, v]) => <li key={k}><b className="capitalize">{k.replace(/([A-Z])/g, " $1")}</b>: {v}</li>)}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} variant={compact ? "outline" : "default"} size={compact ? "sm" : "default"}>{pending ? "Saving…" : submitLabel}</Button>
        {footer}
      </div>
    </form>
  );
}
