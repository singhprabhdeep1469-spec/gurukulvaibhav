import { cn } from "@/lib/utils";

/** Stylised temple gopuram skyline used in the hero and footer. */
export function TempleSkyline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" className={cn("w-full", className)} aria-hidden="true">
      <defs>
        <linearGradient id="ts-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.9" />
          <stop offset="1" stopColor="currentColor" stopOpacity="1" />
        </linearGradient>
      </defs>
      <g fill="url(#ts-g)">
        {/* central gopuram: stacked tiers */}
        <path d="M540 220V150h120v70zM552 150l8-26h80l8 26zM566 124l7-24h54l7 24zM579 100l6-22h30l6 22zM590 78l10-22 10 22z" />
        <circle cx="600" cy="50" r="5" />
        <path d="M598 45h4v-12h-4z" />
        {/* side shrines */}
        <path d="M380 220v-50h90v50zM390 170l12-30h46l12 30zM410 140l15-28 15 28z" />
        <path d="M730 220v-50h90v50zM740 170l12-30h46l12 30zM760 140l15-28 15 28z" />
        {/* mandapa colonnade */}
        <path d="M120 220v-36h250v36zM110 184l20-14h230l20 14z" />
        <path d="M830 220v-36h250v36zM820 184l20-14h230l20 14z" />
        <path d="M0 220v-14h1200v14z" />
        {/* small vimanas */}
        <path d="M220 170l18-30 18 30zM960 170l18-30 18 30z" />
      </g>
      <g fill="none" stroke="currentColor" strokeOpacity=".35">
        {Array.from({ length: 10 }).map((_, i) => (
          <path key={i} d={`M${140 + i * 24} 184v36`} />
        ))}
        {Array.from({ length: 10 }).map((_, i) => (
          <path key={`r${i}`} d={`M${850 + i * 24} 184v36`} />
        ))}
      </g>
    </svg>
  );
}

/** Concentric lotus mandala, used as a faint background motif. */
export function Mandala({ className }: { className?: string }) {
  const petals = (n: number, r: number, len: number, w: number) =>
    Array.from({ length: n }).map((_, i) => (
      <ellipse key={`${r}-${i}`} cx="0" cy={-r} rx={w} ry={len} transform={`rotate(${(360 / n) * i})`} />
    ));
  return (
    <svg viewBox="-200 -200 400 400" className={cn("pointer-events-none", className)} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="0.8">
        <circle r="190" strokeDasharray="2 6" />
        <circle r="170" />
        {petals(32, 150, 18, 6)}
        <circle r="128" />
        {petals(16, 104, 24, 10)}
        <circle r="78" />
        {petals(12, 56, 20, 9)}
        <circle r="32" />
        {petals(8, 18, 12, 5)}
      </g>
    </svg>
  );
}

export function OrnamentDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3 text-gold-500", className)} aria-hidden="true">
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold-400" />
      <svg viewBox="0 0 24 24" className="size-4" fill="currentColor"><path d="M12 2c2 3.5 2 7 0 10-2-3-2-6.5 0-10zm0 10c3-1.6 6.5-1.6 10 0-3.5 1.6-7 1.6-10 0zm0 0c-3-1.6-6.5-1.6-10 0 3.5 1.6 7 1.6 10 0zm0 0c2 3 2 6.5 0 10-2-3.5-2-7 0-10z" /></svg>
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold-400" />
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, align = "center", className }: { eyebrow?: string; title: string; subtitle?: string; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cn("mb-10 max-w-2xl", align === "center" ? "mx-auto text-center" : "", className)}>
      {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
      <h2 className="font-display text-4xl font-semibold leading-tight text-maroon-800 md:text-5xl">{title}</h2>
      {subtitle ? <p className="mt-4 text-base leading-relaxed text-muted md:text-lg">{subtitle}</p> : null}
      {align === "center" ? <OrnamentDivider className="mt-5" /> : null}
    </div>
  );
}
