import Link from "next/link";

export function AdminHeader({ title, description, actions, back }: { title: string; description?: string; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back ? <Link href={back.href} className="text-sm text-saffron-700 hover:underline">← {back.label}</Link> : null}
        <h1 className="font-display text-3xl font-semibold text-maroon-800 sm:text-4xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({ label, value, hint, icon }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-sand bg-parchment p-5">
      <div className="flex items-center justify-between text-sm text-muted">{label}<span className="text-saffron-600 [&_svg]:size-4">{icon}</span></div>
      <p className="mt-2 font-display text-3xl text-maroon-800">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function SearchBox({ defaultValue, placeholder = "Search…", children }: { defaultValue?: string; placeholder?: string; children?: React.ReactNode }) {
  return (
    <form className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={defaultValue} placeholder={placeholder} className="h-10 min-w-60 flex-1 rounded-xl border border-sand bg-white/70 px-3 text-sm outline-none focus:border-saffron-400" />
      {children}
      <button className="h-10 rounded-xl bg-maroon-700 px-4 text-sm text-ivory">Filter</button>
    </form>
  );
}
