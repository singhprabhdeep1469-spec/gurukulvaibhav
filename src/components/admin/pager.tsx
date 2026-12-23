import Link from "next/link";

export function Pager({ page, pageSize, total, query }: { page: number; pageSize: number; total: number; query: Record<string, string | undefined> }) {
  const q = (p: number) => ({ query: Object.fromEntries(Object.entries({ ...query, page: String(p) }).filter(([, v]) => v)) });
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">{total.toLocaleString("en-IN")} total</span>
      <span className="flex gap-4">
        {page > 1 ? <Link className="text-saffron-700" href={q(page - 1)}>← Previous</Link> : null}
        <span className="text-muted">Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span>
        {page * pageSize < total ? <Link className="text-saffron-700" href={q(page + 1)}>Next →</Link> : null}
      </span>
    </div>
  );
}
