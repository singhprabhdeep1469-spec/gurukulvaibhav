import Link from "next/link";
import { CourseCard } from "@/components/course/course-card";
import type { CourseCardData } from "@/lib/search";

const grid = "grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3";

/** Open courses first, then the announced ones, grouped by stream when the list spans several. */
export function CourseResults({ open, upcoming, group, children }: { open: CourseCardData[]; upcoming: CourseCardData[]; group?: boolean; children?: React.ReactNode }) {
  if (!open.length && !upcoming.length) {
    return (
      <div className="border-y border-sand py-14">
        <h2 className="text-3xl text-maroon-800">No course matches that yet</h2>
        <p className="mt-2 max-w-lg text-lg text-muted">Try fewer words, or another spelling. If there is a text you would like to study here, <Link href="/contact" className="font-medium text-saffron-700 underline underline-offset-4">tell us which</Link>.</p>
      </div>
    );
  }
  const groups = group ? [...new Map(upcoming.map((c) => [c.category.slug, c.category])).values()] : [];
  return (
    <div className="space-y-16">
      {open.length ? (
        <section>
          {upcoming.length ? <h2 className="mb-7 text-3xl text-maroon-800 md:text-4xl">Open now</h2> : null}
          <div className={grid}>{open.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          {children}
        </section>
      ) : null}
      {upcoming.length && groups.length > 1
        ? groups.map((g) => (
            <section key={g.slug}>
              <h2 className="mb-7 border-b border-sand pb-3 text-3xl text-maroon-800 md:text-4xl">{g.name}</h2>
              <div className={grid}>{upcoming.filter((c) => c.category.slug === g.slug).map((c) => <CourseCard key={c.id} course={c} />)}</div>
            </section>
          ))
        : upcoming.length ? (
            <section>
              {open.length ? <h2 className="mb-7 text-3xl text-maroon-800 md:text-4xl">In preparation</h2> : null}
              <div className={grid}>{upcoming.map((c) => <CourseCard key={c.id} course={c} />)}</div>
            </section>
          ) : null}
    </div>
  );
}
