import { cn } from "@/lib/utils";

const PALETTES = [
  ["#7a1f1f", "#3d0f10", "#e3cd92"],
  ["#9c430f", "#5c1616", "#f3ac57"],
  ["#4a2b16", "#2b2622", "#d3b46a"],
  ["#5c1616", "#2b1414", "#f9cd90"],
  ["#7d3613", "#3d0f10", "#e3cd92"],
  ["#3e2a1e", "#1d1a17", "#e0a458"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Course cover. Uses the uploaded image when available; otherwise renders generated
 * temple-inspired artwork with the Sanskrit title, so the catalogue always looks finished.
 */
export function CourseCover({ title, titleSanskrit, image, className, seed }: { title: string; titleSanskrit?: string | null; image?: string | null; className?: string; seed?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt={title} loading="lazy" className={cn("aspect-[16/10] w-full object-cover", className)} />
    );
  }
  const h = hash(seed ?? title);
  const [a, b, accent] = PALETTES[h % PALETTES.length]!;
  const petals = 12 + (h % 3) * 4;
  return (
    <div className={cn("relative aspect-[16/10] w-full overflow-hidden", className)} style={{ background: `radial-gradient(120% 90% at 50% 110%, ${a} 0%, ${b} 70%)` }} role="img" aria-label={title}>
      <svg viewBox="-100 -100 200 200" className="absolute -right-10 -top-12 h-[150%] opacity-25" style={{ color: accent }} aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="0.7">
          <circle r="92" strokeDasharray="1.5 3" />
          <circle r="80" />
          {Array.from({ length: petals }).map((_, i) => (
            <ellipse key={i} cx="0" cy="-58" rx="7" ry="20" transform={`rotate(${(360 / petals) * i})`} />
          ))}
          <circle r="34" />
          {Array.from({ length: 8 }).map((_, i) => (
            <ellipse key={`i${i}`} cx="0" cy="-20" rx="5" ry="12" transform={`rotate(${45 * i})`} />
          ))}
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-8 opacity-30" style={{ backgroundImage: `radial-gradient(circle at 6px 6px, ${accent} 1.6px, transparent 2px)`, backgroundSize: "16px 12px" }} />
      <div className="absolute inset-0 flex flex-col items-start justify-end p-5">
        {titleSanskrit ? (
          <span className="sanskrit text-2xl leading-snug md:text-[1.7rem]" style={{ color: accent }}>
            {titleSanskrit}
          </span>
        ) : null}
        <span className="font-display text-lg font-semibold leading-tight text-ivory/95">{title}</span>
      </div>
    </div>
  );
}
