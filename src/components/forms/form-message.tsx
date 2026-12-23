import { CheckCircle2, AlertCircle } from "lucide-react";
import type { ActionResult } from "@/lib/actions";

export function FormMessage({ state }: { state: ActionResult<unknown> | undefined }) {
  if (!state) return null;
  if (!state.ok) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
        {state.message}
      </p>
    );
  }
  return null;
}

export function fieldError(state: ActionResult<unknown> | undefined, name: string) {
  return state && !state.ok ? state.fieldErrors?.[name] : undefined;
}
