/** Minimal accessible SVG bar chart for daily series (server-rendered, no client JS). */
export function BarChart({ data, format = (v: number) => String(v), label }: { data: { day: string; value: number }[]; format?: (v: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / data.length;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <figure>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label={`${label}: total ${format(total)}`}>
        {[10, 20, 30].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="currentColor" className="text-sand" strokeWidth="0.15" />)}
        {data.map((d, i) => {
          const h = (d.value / max) * 38;
          return (
            <rect key={d.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={Math.max(h, d.value ? 0.4 : 0)} rx="0.4" className="fill-saffron-500 hover:fill-maroon-700">
              <title>{`${d.day}: ${format(d.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-muted"><span>{data[0]?.day}</span><span>{data.at(-1)?.day}</span></figcaption>
    </figure>
  );
}
