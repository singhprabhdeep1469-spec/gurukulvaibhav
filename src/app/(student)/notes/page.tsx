import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { EmptyState } from "@/components/ui/misc";
import { formatTimestamp } from "@/lib/utils";
import { DeleteNoteButton } from "@/components/student/delete-buttons";

export const metadata: Metadata = { title: "My notes" };

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser("/notes");
  const q = (await searchParams).q?.trim().slice(0, 100);
  const notes = await db.note.findMany({
    where: { userId: user.id, ...(q ? { content: { contains: q, mode: "insensitive" } } : {}) },
    orderBy: { updatedAt: "desc" },
    include: { lesson: { select: { id: true, title: true } }, course: { select: { slug: true, title: true } } },
    take: 200,
  });
  const byCourse = new Map<string, typeof notes>();
  for (const n of notes) byCourse.set(n.course.title, [...(byCourse.get(n.course.title) ?? []), n]);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-semibold text-maroon-800">My notes</h1>
        <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search notes…" aria-label="Search notes" className="h-10 rounded-full border border-sand bg-parchment px-4 text-sm" /></form>
      </div>
      {notes.length === 0 ? <div className="mt-8"><EmptyState icon={<NotebookPen />} title={q ? "No matching notes" : "No notes yet"} body="Take timestamped notes while watching any lesson." /></div> : (
        <div className="mt-6 space-y-8">
          {[...byCourse.entries()].map(([course, list]) => (
            <section key={course}>
              <h2 className="mb-3 font-display text-2xl text-maroon-800">{course}</h2>
              <ul className="space-y-3">
                {list.map((n) => (
                  <li key={n.id} className="rounded-2xl border border-sand bg-parchment p-4">
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-muted">
                      <Link href={`/learn/${n.course.slug}/${n.lesson.id}`} className="font-medium text-saffron-700 hover:underline">{n.lesson.title}{n.positionSec != null ? ` · ${formatTimestamp(n.positionSec)}` : ""}</Link>
                      <span className="ml-auto">{n.updatedAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}</span>
                      <DeleteNoteButton id={n.id} />
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed">{n.content}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
