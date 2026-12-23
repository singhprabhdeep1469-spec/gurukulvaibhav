import { cn } from "@/lib/utils";

export { TempleSkyline } from "@/components/brand/temple";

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

export function SectionHeading({ eyebrow, title, subtitle, align = "left", className }: { eyebrow?: string; title: string; subtitle?: string; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cn("mb-10 max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
      <h2 className="font-display text-[2rem] leading-tight text-maroon-800 md:text-5xl">{title}</h2>
      {subtitle ? <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{subtitle}</p> : null}
    </div>
  );
}
