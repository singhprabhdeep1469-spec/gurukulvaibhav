import type { CatalogFilters } from "@/lib/search";

const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "ALL_LEVELS"] as const;

/** Whitelist-parse URL search params into catalog filters. */
export function parseCatalogParams(sp: Record<string, string | string[] | undefined>): CatalogFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const level = one("level");
  const price = one("price");
  const duration = one("duration");
  const sort = one("sort");
  return {
    q: one("q")?.slice(0, 100) || undefined,
    category: one("category")?.slice(0, 80) || undefined,
    instructor: one("instructor")?.slice(0, 80) || undefined,
    level: LEVELS.includes(level as never) ? (level as CatalogFilters["level"]) : undefined,
    price: ["free", "paid", "membership"].includes(price ?? "") ? (price as CatalogFilters["price"]) : undefined,
    duration: ["short", "medium", "long"].includes(duration ?? "") ? (duration as CatalogFilters["duration"]) : undefined,
    sort: ["newest", "rating", "duration"].includes(sort ?? "") ? (sort as CatalogFilters["sort"]) : undefined,
    page: Math.max(1, Math.min(500, Number(one("page")) || 1)),
  };
}
