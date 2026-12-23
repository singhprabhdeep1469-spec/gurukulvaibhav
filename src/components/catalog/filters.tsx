import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogFilters as Filters } from "@/lib/search";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string };
const LEVELS: Opt[] = [{ value: "BEGINNER", label: "Beginner" }, { value: "INTERMEDIATE", label: "Intermediate" }, { value: "ADVANCED", label: "Advanced" }];
const PRICES: Opt[] = [{ value: "free", label: "Free" }, { value: "paid", label: "Paid" }, { value: "membership", label: "Members only" }];
const LENGTHS: Opt[] = [{ value: "short", label: "Under 2 hours" }, { value: "medium", label: "2 to 10 hours" }, { value: "long", label: "Over 10 hours" }];
const SORTS: Opt[] = [{ value: "", label: "Most popular" }, { value: "newest", label: "Newest" }, { value: "rating", label: "Highest rated" }, { value: "duration", label: "Longest" }];

/**
 * Catalogue filters as plain links and a plain form, so they work before any script loads and every view has an address.
 * Price, length and order appear once at least one course is open: until then there is nothing for them to act on.
 */
export function CatalogFilters({ basePath, filters, streams, hasOpen }: { basePath: string; filters: Filters; streams?: Opt[]; hasOpen: boolean }) {
  const current: Record<string, string | undefined> = { q: filters.q, category: streams ? filters.category : undefined, level: filters.level, price: filters.price, duration: filters.duration, sort: filters.sort };
  const href = (key: string, value: string | undefined) => {
    const q = new URLSearchParams(Object.entries({ ...current, [key]: value }).filter(([, v]) => v) as [string, string][]).toString();
    return q ? `${basePath}?${q}` : basePath;
  };
  const rows: { key: string; label: string; options: Opt[] }[] = [
    ...(streams ? [{ key: "category", label: "Stream", options: streams }] : []),
    { key: "level", label: "Level", options: LEVELS },
    ...(hasOpen ? [{ key: "price", label: "Price", options: PRICES }, { key: "duration", label: "Length", options: LENGTHS }] : []),
  ];
  const active = Object.entries(current).some(([k, v]) => v && k !== "sort");

  return (
    <div className="space-y-4">
      <form action={basePath} className="flex max-w-xl items-center gap-2 rounded-md border border-gold-500 bg-parchment py-1.5 pl-3.5 pr-1.5 focus-within:border-maroon-700">
        <Search className="size-5 shrink-0 text-muted" />
        <input id="q" name="q" type="search" defaultValue={filters.q} aria-label="Search courses" placeholder="Rudram, Gita, गायत्री…" className="h-10 w-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
        {Object.entries(current).map(([k, v]) => (v && k !== "q" ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        <Button type="submit" variant="maroon" className="rounded-sm text-base">Search</Button>
      </form>
      {rows.map((r) => (
        <div key={r.key} className="-mx-3 flex flex-wrap items-center gap-1 sm:mx-0">
          <span className="w-full px-3 text-base text-muted sm:w-16 sm:px-0">{r.label}</span>
          {r.options.map((o) => {
            const on = current[r.key] === o.value;
            return (
              <Link key={o.value} href={href(r.key, on ? undefined : o.value)} scroll={false} aria-current={on ? "true" : undefined} className={cn("inline-flex min-h-10 items-center rounded-md px-3 text-base transition-colors", on ? "bg-maroon-700 text-ivory" : "text-charcoal underline decoration-gold-400 underline-offset-[5px] hover:bg-cream")}>
                {o.label}
              </Link>
            );
          })}
        </div>
      ))}
      {hasOpen ? (
        <div className="-mx-3 flex flex-wrap items-center gap-1 sm:mx-0">
          <span className="w-full px-3 text-base text-muted sm:w-16 sm:px-0">Order</span>
          {SORTS.map((o) => <Link key={o.value} href={href("sort", o.value || undefined)} scroll={false} aria-current={(filters.sort ?? "") === o.value ? "true" : undefined} className={cn("inline-flex min-h-10 items-center rounded-md px-3 text-base", (filters.sort ?? "") === o.value ? "bg-maroon-700 text-ivory" : "text-charcoal hover:bg-cream")}>{o.label}</Link>)}
        </div>
      ) : null}
      {active ? <Link href={basePath} className="inline-flex min-h-10 items-center text-base font-medium text-saffron-700 underline underline-offset-4">Clear all filters</Link> : null}
    </div>
  );
}
