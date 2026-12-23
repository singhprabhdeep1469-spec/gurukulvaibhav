import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { searchContent, searchCourses, searchUpcoming } from "@/lib/search";
import { CourseCard } from "@/components/course/course-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [courses, upcoming, content, instructors] = q
    ? await Promise.all([
        searchCourses({ q }),
        searchUpcoming({ q }),
        searchContent(q),
        db.instructor.findMany({ where: { isActive: true, name: { contains: q, mode: "insensitive" } }, take: 6 }),
      ])
    : [null, [], null, []];
  const found = [...(courses?.items ?? []), ...upcoming];
  const total = (courses?.total ?? 0) + upcoming.length;
  return (
    <div className="container-page pb-16 pt-12">
      <h1 className="mx-auto mb-5 max-w-2xl text-4xl text-maroon-800">Search</h1>
      <form className="mx-auto flex max-w-2xl items-center gap-2 rounded-md border border-gold-500 bg-parchment py-1.5 pl-4 pr-1.5" action="/search">
        <Search className="size-5 text-muted" />
        <input name="q" defaultValue={q} autoFocus aria-label="Search" placeholder="Rudram, Gita, गायत्री…" className="h-11 w-full min-w-0 flex-1 bg-transparent text-base outline-none" />
        <Button type="submit" variant="maroon" className="rounded-sm text-base">Search</Button>
      </form>
      {!q ? (
        <div className="mx-auto mt-10 max-w-2xl text-base text-muted">
          <p>Try {["Rudram", "Gita", "Hanuman", "Sri Suktam", "sandhi", "Lalitha"].map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="mx-1 inline-block rounded-full bg-cream px-3 py-1 text-charcoal hover:bg-sand">{s}</Link>)}</p>
        </div>
      ) : (
        <div className="mt-12 space-y-14">
          <section>
            <h2 className="font-display text-3xl text-maroon-800">Courses <span className="text-lg text-muted">({total})</span></h2>
            {found.length ? <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{found.slice(0, 6).map((c) => <CourseCard key={c.id} course={c} />)}</div> : <p className="mt-3 text-sm text-muted">No courses match “{q}”.</p>}
            {total > 6 ? <Link href={`/courses?q=${encodeURIComponent(q)}`} className="mt-4 inline-block text-sm text-saffron-700">See all course results</Link> : null}
          </section>
          {content!.texts.length ? (
            <section>
              <h2 className="font-display text-3xl text-maroon-800">Verses & mantras</h2>
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {content!.texts.map((t) => (
                  <li key={t.id}>
                    <Link href={`/library/${t.collection?.slug}?section=${t.section?.id ?? ""}#verse-${t.id}`} className="block rounded-2xl border border-sand bg-parchment p-5 hover:border-gold-400">
                      <p className="text-xs font-semibold text-saffron-700">{t.collection?.title} · {t.reference}</p>
                      <p className="sanskrit mt-2 line-clamp-2 whitespace-pre-line text-lg text-maroon-800">{t.devanagari}</p>
                      {t.transliteration ? <p className="line-clamp-1 text-sm italic text-muted">{t.transliteration}</p> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {content!.lessons.length ? (
            <section>
              <h2 className="font-display text-3xl text-maroon-800">Lessons</h2>
              <ul className="mt-4 divide-y divide-sand rounded-2xl border border-sand bg-parchment">
                {content!.lessons.map((l) => (
                  <li key={l.id}><Link href={`/courses/${l.course.slug}`} className="flex justify-between gap-4 px-5 py-3 text-sm hover:bg-cream"><span>{l.title}</span><span className="text-muted">{l.course.title}</span></Link></li>
                ))}
              </ul>
            </section>
          ) : null}
          {instructors.length ? (
            <section>
              <h2 className="font-display text-3xl text-maroon-800">Teachers</h2>
              <ul className="mt-4 flex flex-wrap gap-3">{instructors.map((t) => <li key={t.id}><Link href={`/instructors/${t.slug}`} className="inline-block rounded-full border border-sand bg-parchment px-4 py-2 text-sm hover:border-gold-400">{t.name}</Link></li>)}</ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
