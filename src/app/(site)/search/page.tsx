import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { searchContent, searchCourses } from "@/lib/search";
import { CourseCard } from "@/components/course/course-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [courses, content, instructors] = q
    ? await Promise.all([
        searchCourses({ q }),
        searchContent(q),
        db.instructor.findMany({ where: { isActive: true, name: { contains: q, mode: "insensitive" } }, take: 6 }),
      ])
    : [null, null, []];
  return (
    <div className="container-page py-12">
      <form className="mx-auto flex max-w-2xl items-center gap-2 rounded-full border border-sand bg-parchment py-2 pl-5 pr-2 shadow-sm" action="/search">
        <Search className="size-5 text-muted" />
        <input name="q" defaultValue={q} autoFocus aria-label="Search" placeholder="Courses, stotrams, mantras, Sanskrit words, teachers…" className="h-10 flex-1 bg-transparent outline-none" />
        <Button type="submit">Search</Button>
      </form>
      {!q ? (
        <div className="mx-auto mt-10 max-w-2xl text-center text-sm text-muted">
          <p>Try: {["Rudram", "Gita 2.47", "कर्मणि", "Sri Suktam", "sandhi", "Lalitha"].map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="mx-1 inline-block rounded-full bg-cream px-3 py-1 text-charcoal hover:bg-sand">{s}</Link>)}</p>
        </div>
      ) : (
        <div className="mt-12 space-y-14">
          <section>
            <h2 className="font-display text-3xl text-maroon-800">Courses <span className="text-lg text-muted">({courses!.total})</span></h2>
            {courses!.items.length ? <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{courses!.items.slice(0, 8).map((c) => <CourseCard key={c.id} course={c} />)}</div> : <p className="mt-3 text-sm text-muted">No courses match “{q}”.</p>}
            {courses!.total > 8 ? <Link href={`/courses?q=${encodeURIComponent(q)}`} className="mt-4 inline-block text-sm text-saffron-700">See all course results →</Link> : null}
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
