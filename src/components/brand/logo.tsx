import Link from "next/link";
import { cn } from "@/lib/utils";

export function LotusMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-9", className)} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#7a1f1f" />
      <circle cx="24" cy="24" r="20.5" fill="none" stroke="#d3b46a" strokeWidth="0.8" strokeDasharray="1.5 2.2" />
      <g fill="#e3cd92">
        <path d="M24 12c3.2 4 3.8 9 0 15-3.8-6-3.2-11 0-15z" />
        <path d="M24 27c-2.5-5-7.2-8.2-12.5-8.3 1.2 5.6 5.5 8.6 12.5 8.3z" opacity=".9" />
        <path d="M24 27c2.5-5 7.2-8.2 12.5-8.3-1.2 5.6-5.5 8.6-12.5 8.3z" opacity=".9" />
        <path d="M24 27c-4.8-1.8-9.6-1.2-13.6 1.8 4.2 2.6 9 2.2 13.6-1.8zM24 27c4.8-1.8 9.6-1.2 13.6 1.8-4.2 2.6-9 2.2-13.6-1.8z" opacity=".75" />
      </g>
      <path d="M13 32.5h22" stroke="#e3cd92" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M16 35.5h16" stroke="#e3cd92" strokeWidth="0.9" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Gurukul home">
      <LotusMark />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-[1.6rem] font-semibold tracking-tight", light ? "text-ivory" : "text-maroon-800")}>Gurukul</span>
        <span className={cn("text-[0.6rem] font-medium uppercase tracking-[0.28em]", light ? "text-gold-300" : "text-gold-600")}>Vedic learning</span>
      </span>
    </Link>
  );
}
