import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { SectionHeading } from "@/components/brand/ornaments";

export const metadata: Metadata = { title: "Scripture library", description: "Read Sanskrit texts with Devanagari, transliteration, word meanings and translations." };

export default async function LibraryPage() {
  const collections = await db.textCollection.findMany({
    where: { isPublished: true },
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { texts: true } }, sections: { where: { parentId: null }, select: { id: true } } },
  });
  return (
    <div className="container-page py-14">
      <SectionHeading title="Scripture library" subtitle="Every text with Devanagari, transliteration, word-by-word meanings, translations and pronunciation guidance." />
      {collections.length === 0 ? <p className="text-lg">No text has been published here yet. <Link href="/courses" className="font-medium text-saffron-700 underline underline-offset-4">See the courses in preparation</Link>.</p> : null}
      <div className="grid gap-6 md:grid-cols-3">
        {collections.map((c) => (
          <Link key={c.id} href={`/library/${c.slug}`} className="group rounded-2xl border border-sand bg-parchment p-7 transition hover:-translate-y-0.5 hover:border-gold-400">
            {c.titleDevanagari ? <p className="sanskrit text-3xl text-saffron-700">{c.titleDevanagari}</p> : null}
            <h2 className="mt-1 font-display text-3xl text-maroon-800">{c.title}</h2>
            <p className="mt-3 line-clamp-3 text-sm text-muted">{c.description}</p>
            <p className="mt-5 text-xs font-semibold text-saffron-700">{c.sections.length} {c.levelLabels[0]?.toLowerCase() ?? "section"}s · {c._count.texts} texts</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
