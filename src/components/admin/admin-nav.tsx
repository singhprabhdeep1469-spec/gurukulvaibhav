"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavGroup = { label: string; items: { href: string; label: string; icon: React.ReactNode }[] };

export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-400/80">{g.label}</p>
          {g.items.map((i) => {
            const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
            return (
              <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm [&_svg]:size-4", active ? "bg-saffron-600 text-white" : "text-ivory/80 hover:bg-white/10 hover:text-ivory")}>
                {i.icon}
                {i.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
