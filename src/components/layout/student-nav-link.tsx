"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function StudentNavLink({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors [&_svg]:size-4", active ? "bg-maroon-700 text-ivory" : "text-charcoal hover:bg-cream")}>
      {icon}
      {label}
    </Link>
  );
}
