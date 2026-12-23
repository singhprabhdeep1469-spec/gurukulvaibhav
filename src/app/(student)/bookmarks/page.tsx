import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Heart, Star } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { EmptyState } from "@/components/ui/misc";
import { formatTimestamp } from "@/lib/utils";
import { DeleteBookmarkButton } from "@/components/student/delete-buttons";

export const metadata: Metadata = { title: "Bookmarks & saved" };

export default async function BookmarksPage() {
  const user = await requireUser("/bookmarks");
  const [saved, bookmarks, favorites] = await Promise.all([
    db.savedLesson.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { lesson: { select: { id: true, title: true, course: { select: { slug: true, title: true } } } } } }),
    db.bookmark.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { lesson: { select: { id: true, title: true, course: { select: { slug: true, title: true } } } } } }),
    db.favoriteText.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { text: { include: { collection: { select: { slug: true, title: true } } } } } }),
  ]);
  return (
    <div className="space-y-10">
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Bookmarks & saved</h1>
      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-2xl text-maroon-800"><Star className="size-5 text-gold-500" />Saved lessons</h2>
        {saved.length === 0 ? <EmptyState title="No saved lessons" body="Use “Save” in the lesson player to keep lessons handy." /> : (
          <ul className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
            {saved.map((s) => <li key={s.lessonId}><Link href={`/learn/${s.lesson.course.slug}/${s.lesson.id}`} className="flex justify-between gap-4 px-5 py-3 text-sm hover:bg-cream"><span>{s.lesson.title}</span><span className="text-muted">{s.lesson.course.title}</span></Link></li>)}
          </ul>
        )}
      </section>
      <section id="bookmarks">
        <h2 className="mb-3 flex items-center gap-2 font-display text-2xl text-maroon-800"><Bookmark className="size-5 text-gold-500" />Video bookmarks</h2>
        {bookmarks.length === 0 ? <EmptyState title="No bookmarks" body="Bookmark moments in a video to return to them later." /> : (
          <ul className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
            {bookmarks.map((b) => (
              <li key={b.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="rounded-full bg-cream px-2 py-0.5 font-mono text-xs text-saffron-700">{formatTimestamp(b.positionSec)}</span>
                <Link href={`/learn/${b.lesson.course.slug}/${b.lesson.id}`} className="flex-1 hover:text-maroon-700">{b.label ? `${b.label} — ` : ""}{b.lesson.title}<span className="block text-xs text-muted">{b.lesson.course.title}</span></Link>
                <DeleteBookmarkButton id={b.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-2xl text-maroon-800"><Heart className="size-5 text-saffron-600" />Favourite verses</h2>
        {favorites.length === 0 ? <EmptyState title="No favourite verses" body="Tap the heart on any verse in reading mode." /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {favorites.map((f) => (
              <Link key={f.textId} href={`/library/${f.text.collection?.slug}?section=${f.text.sectionId ?? ""}`} className="rounded-2xl border border-sand bg-parchment p-5 hover:border-gold-400">
                <p className="text-xs font-semibold text-saffron-700">{f.text.collection?.title} · {f.text.reference}</p>
                <p className="sanskrit mt-2 line-clamp-3 whitespace-pre-line text-lg text-maroon-800">{f.text.devanagari}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
