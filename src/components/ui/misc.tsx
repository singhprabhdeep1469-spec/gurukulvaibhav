import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, initials } from "@/lib/utils";

export const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.85rem] font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "bg-saffron-100 text-saffron-800",
      maroon: "bg-maroon-700 text-ivory",
      gold: "bg-gold-300 text-maroon-900 ring-1 ring-gold-400/60",
      outline: "border border-sand text-muted",
      success: "bg-emerald-100 text-emerald-800",
      danger: "bg-red-100 text-red-800",
      muted: "bg-cream text-muted",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"} className={cn("h-2 w-full overflow-hidden rounded-full bg-sand/70", className)}>
      <div className="h-full rounded-full bg-gradient-to-r from-saffron-500 to-gold-500 transition-all" style={{ width: `${v}%` }} />
    </div>
  );
}

export function Avatar({ src, name, className }: { src?: string | null; name?: string | null; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-maroon-700 text-xs font-semibold text-ivory", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name ?? ""} className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-sand/60", className)} />;
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-sand", className)} />;
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sand bg-parchment/60 px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-gold-500 [&_svg]:size-10">{icon}</div> : null}
      <h3 className="font-display text-2xl text-maroon-800">{title}</h3>
      {body ? <p className="mt-1 max-w-md text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-gold-500", className)} aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="size-3.5" fill={i <= Math.round(value) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3">
          <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.8l-5.1 2.6 1-5.6-4.1-4 5.7-.8z" />
        </svg>
      ))}
    </span>
  );
}

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-sand bg-parchment">
      <table className={cn("w-full text-left text-sm [&_th]:bg-cream/70 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted [&_td]:border-t [&_td]:border-sand [&_td]:px-4 [&_td]:py-3 [&_tr:hover_td]:bg-cream/30", className)} {...props} />
    </div>
  );
}
