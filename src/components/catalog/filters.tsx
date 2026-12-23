"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string };

export function CatalogFilters({ categories, hideCategory }: { categories: Opt[]; hideCategory?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  const groups: { key: string; label: string; options: Opt[] }[] = [
    ...(hideCategory ? [] : [{ key: "category", label: "Category", options: categories }]),
    { key: "level", label: "Level", options: [{ value: "BEGINNER", label: "Beginner" }, { value: "INTERMEDIATE", label: "Intermediate" }, { value: "ADVANCED", label: "Advanced" }, { value: "ALL_LEVELS", label: "All levels" }] },
    { key: "price", label: "Price", options: [{ value: "free", label: "Free" }, { value: "paid", label: "Paid" }, { value: "membership", label: "Members only" }] },
    { key: "duration", label: "Duration", options: [{ value: "short", label: "Under 2 hours" }, { value: "medium", label: "2–10 hours" }, { value: "long", label: "10+ hours" }] },
  ];

  return (
    <div className={cn("space-y-6 transition-opacity", pending && "opacity-60")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q") ?? "").trim());
        }}
      >
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted" htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={params.get("q") ?? ""} placeholder="Course, stotram, mantra…" className="h-10 w-full rounded-lg border border-sand bg-parchment px-3 text-sm outline-none focus:border-saffron-400" />
      </form>
      {groups.map((g) => (
        <fieldset key={g.key}>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{g.label}</legend>
          <div className="flex flex-wrap gap-1.5 lg:flex-col lg:items-stretch">
            {g.options.map((o) => {
              const active = params.get(g.key) === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set(g.key, active ? "" : o.value)}
                  className={cn("rounded-full px-3 py-1.5 text-left text-sm transition-colors lg:rounded-lg cursor-pointer", active ? "bg-maroon-700 text-ivory" : "bg-parchment text-charcoal hover:bg-cream border border-sand lg:border-transparent")}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted" htmlFor="sort">Sort by</label>
        <Select id="sort" value={params.get("sort") ?? "popular"} onChange={(e) => set("sort", e.target.value === "popular" ? "" : e.target.value)}>
          <option value="popular">Most popular</option>
          <option value="newest">Newest</option>
          <option value="rating">Highest rated</option>
          <option value="duration">Longest</option>
        </Select>
      </div>
      {params.toString() ? (
        <button type="button" className="text-sm text-saffron-700 underline cursor-pointer" onClick={() => start(() => router.push(pathname))}>Clear all filters</button>
      ) : null}
    </div>
  );
}
