import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { sectionSubtree, toVerseData, verseInclude } from "@/lib/scripture";
import { ReadingPanel } from "@/components/sanskrit/reading-panel";
import { RecitationPractice } from "@/components/sanskrit/recitation-practice";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ collection: string }>; searchParams: Promise<{ section?: string; mode?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await db.textCollection.findUnique({ where: { slug: (await params).collection } });
  return c ? { title: `${c.title} — read with meaning`, description: c.description ?? undefined } : { title: "Not found" };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { collection: slug } = await params;
  const sp = await searchParams;
  const collection = await db.textCollection.findUnique({
    where: { slug },
    include: { sections: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { texts: true } } } } },
  });
  if (!collection || !collection.isPublished) notFound();

  const roots = collection.sections.filter((s) => !s.parentId);
  const childrenOf = (id: string) => collection.sections.filter((s) => s.parentId === id);
  // Flattened reading order for prev/next navigation (leaf sections, or roots without children)
  const order = roots.flatMap((r) => (childrenOf(r.id).length ? childrenOf(r.id) : [r]));
  const current = collection.sections.find((s) => s.id === sp.section) ?? order[0];
  const idx = current ? order.findIndex((s) => s.id === current.id) : -1;
  const ids = current ? await sectionSubtree(current.id) : [];
  const [texts, session] = await Promise.all([
    db.sanskritText.findMany({ where: { collectionId: collection.id, ...(ids.length ? { sectionId: { in: ids } } : {}) }, include: verseInclude, orderBy: [{ sortOrder: "asc" }] }),
    auth(),
  ]);
  const favorites = session?.user ? (await db.favoriteText.findMany({ where: { userId: session.user.id, textId: { in: texts.map((t) => t.id) } }, select: { textId: true } })).map((f) => f.textId) : [];
  const verses = texts.map((t) => toVerseData(t));
  const practice = sp.mode === "practice";
  const parent = current?.parentId ? collection.sections.find((s) => s.id === current.parentId) : null;

  return (
    <div className="container-page py-10">
      <nav className="text-sm text-muted"><Link href="/library" className="hover:text-charcoal">Library</Link> / {collection.title}</nav>
      <header className="mt-4">
        {collection.titleDevanagari ? <p className="sanskrit text-3xl text-saffron-700">{collection.titleDevanagari}</p> : null}
        <h1 className="font-display text-5xl font-semibold text-maroon-800">{collection.title}</h1>
      </header>
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{collection.levelLabels.join(" · ") || "Sections"}</p>
          <ul className="space-y-0.5 text-sm">
            {roots.map((r) => {
              const kids = childrenOf(r.id);
              return (
                <li key={r.id}>
                  <Link href={`/library/${slug}?section=${r.id}`} className={cn("block rounded-lg px-3 py-1.5 hover:bg-cream", current?.id === r.id && "bg-maroon-700 text-ivory hover:bg-maroon-700")}>
                    {r.title}{r._count.texts ? <span className="ml-1 text-xs opacity-60">({r._count.texts})</span> : null}
                  </Link>
                  {kids.length ? (
                    <ul className="ml-3 mt-0.5 grid grid-cols-3 gap-1 border-l border-sand pl-2 lg:grid-cols-2">
                      {kids.map((k) => (
                        <li key={k.id}>
                          <Link href={`/library/${slug}?section=${k.id}`} className={cn("block rounded-md px-2 py-1 text-xs hover:bg-cream", current?.id === k.id && "bg-saffron-600 text-white hover:bg-saffron-600")}>{k.title}</Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </aside>
        <section>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              {parent ? <p className="text-xs uppercase tracking-wider text-saffron-700">{parent.title}</p> : null}
              <h2 className="font-display text-3xl text-maroon-800">{current?.title}</h2>
              {current?.summary ? <p className="text-sm text-muted">{current.summary}</p> : null}
            </div>
            <div className="inline-flex rounded-full border border-sand bg-cream/60 p-1 text-sm">
              <Link href={`/library/${slug}?section=${current?.id ?? ""}`} className={cn("rounded-full px-3 py-1", !practice && "bg-parchment shadow-sm text-maroon-800")}>Read</Link>
              <Link href={`/library/${slug}?section=${current?.id ?? ""}&mode=practice`} className={cn("rounded-full px-3 py-1", practice && "bg-parchment shadow-sm text-maroon-800")}>Recitation practice</Link>
            </div>
          </div>
          {verses.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-sand p-8 text-center text-sm text-muted">Texts for this section have not been added yet. Administrators can add them in Admin → Scripture.</p>
          ) : practice ? (
            <RecitationPractice verses={verses} />
          ) : (
            <ReadingPanel verses={verses} favorites={favorites} signedIn={Boolean(session?.user)} />
          )}
          <div className="mt-8 flex justify-between">
            {idx > 0 ? <Button asChild variant="outline"><Link href={`/library/${slug}?section=${order[idx - 1]!.id}${practice ? "&mode=practice" : ""}`}><ChevronLeft />{order[idx - 1]!.title}</Link></Button> : <span />}
            {idx >= 0 && idx < order.length - 1 ? <Button asChild variant="outline"><Link href={`/library/${slug}?section=${order[idx + 1]!.id}${practice ? "&mode=practice" : ""}`}>{order[idx + 1]!.title}<ChevronRight /></Link></Button> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
