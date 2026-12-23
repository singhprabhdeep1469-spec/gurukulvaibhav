import Link from "next/link";
import { cn } from "@/lib/utils";

export function Pagination({ page, pages, basePath, params }: { page: number; pages: number; basePath: string; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    if (p > 1) q.set("page", String(p));
    else q.delete("page");
    return `${basePath}?${q}`;
  };
  return (
    <nav className="mt-10 flex items-center justify-center gap-1" aria-label="Pagination">
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <Link key={p} href={href(p)} aria-current={p === page ? "page" : undefined} className={cn("inline-flex size-9 items-center justify-center rounded-full text-sm", p === page ? "bg-maroon-700 text-ivory" : "hover:bg-cream")}>
          {p}
        </Link>
      ))}
    </nav>
  );
}
