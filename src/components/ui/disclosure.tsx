import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Native open/close row. The answer is always in the page, so search engines and readers without scripts get it too. */
export function Disclosure({ summary, children, className, ...props }: Omit<React.ComponentProps<"details">, "title"> & { summary: React.ReactNode }) {
  return (
    <details className={cn("disclosure border-b border-sand", className)} {...props}>
      <summary className="flex min-h-14 items-center justify-between gap-4 py-3.5 text-lg font-medium text-charcoal hover:text-maroon-700">
        <span className="min-w-0 flex-1">{summary}</span>
        <ChevronDown className="chevron size-5 shrink-0 text-saffron-700 transition-transform" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
