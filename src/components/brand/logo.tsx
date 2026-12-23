import Link from "next/link";
import { cn } from "@/lib/utils";

/** A lamp burning in a shrine doorway. */
export function LampMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} aria-hidden="true">
      <path d="M5 46V24C5 13 14 11 24 2c10 9 19 11 19 22v22z" fill="#7a1f1f" />
      <path d="M10 46V25.5c0-7.5 6.5-9.5 14-16 7.5 6.5 14 8.5 14 16V46" fill="none" stroke="#d3b46a" strokeWidth="1.5" />
      <path d="M24 16c4.2 5.2 5.4 8.4 5.4 11.2a5.4 5.4 0 0 1-10.800 0C18.600 24.4 19.800 21.2 24 16z" fill="#f3ac57" />
      <path d="M24 23c1.800 2.300 2.300 3.600 2.300 4.900a2.300 2.300 0 0 1-4.600 0c0-1.300.5-2.600 2.300-4.900z" fill="#fff6ea" />
      <path d="M13.5 33.5h21c-.8 4.800-4.700 7.5-10.5 7.5s-9.700-2.700-10.5-7.5z" fill="#e3cd92" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Gurukul home">
      <LampMark />
      <span className="flex items-baseline gap-2.5 leading-none">
        <span className={cn("font-display text-[1.7rem]", light ? "text-ivory" : "text-maroon-800")}>Gurukul</span>
        <span lang="sa" className={cn("hidden font-display text-lg sm:inline", light ? "text-gold-300" : "text-saffron-700")}>गुरुकुलम्</span>
      </span>
    </Link>
  );
}
