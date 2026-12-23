import Link from "next/link";
import type { Category } from "@prisma/client";
import { ArrowRight } from "lucide-react";
import { DEFAULT_ACCENT, inkOn } from "@/lib/colour";
import { pluralize } from "@/lib/utils";

export type StreamData = Pick<Category, "id" | "slug" | "name" | "nameSanskrit" | "description" | "accentColor"> & { open: number; upcoming: number };

/** "2 courses open, 10 in preparation" and its shorter forms. */
export function streamCount({ open, upcoming }: { open: number; upcoming: number }) {
  if (open && upcoming) return `${pluralize(open, "course")} open, ${upcoming} in preparation`;
  if (open) return pluralize(open, "course");
  if (upcoming) return `${pluralize(upcoming, "course")} in preparation`;
  return "Coming soon";
}

/** The streams of study as a bundle of palm-leaf pages, tied by two cords. */
export function StreamBundle({ streams, heading: H = "h3" }: { streams: StreamData[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="bundle space-y-3.5 py-0">
      {streams.map((c) => {
        const bg = c.accentColor ?? DEFAULT_ACCENT;
        return (
          <li key={c.id} className="relative z-10">
            <Link href={`/categories/${c.slug}`} className="leaf group block px-9 transition-transform duration-300 hover:-translate-y-0.5 sm:px-11" data-ink={inkOn(bg)} style={{ "--leaf": bg, "--hole": "var(--color-maroon-900)" } as React.CSSProperties}>
              <span className="leaf-rule grid gap-x-10 gap-y-1 px-4 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] md:items-center md:px-8">
                {c.nameSanskrit ? <span lang="sa" className="font-display text-[2.1rem] leading-[1.5] md:text-[2.6rem]">{c.nameSanskrit}</span> : null}
                <span className="min-w-0">
                  <H className="text-xl md:text-2xl">{c.name}</H>
                  {c.description ? <span className="mt-1 block text-base leading-relaxed opacity-85">{c.description}</span> : null}
                </span>
                <span className="mt-3 inline-flex items-center gap-2 text-base font-semibold md:mt-0 md:w-44 md:justify-end md:text-right">
                  {streamCount(c)}<ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
