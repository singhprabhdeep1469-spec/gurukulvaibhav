"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  Award,
  Bookmark,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Columns2,
  FileText,
  Lock,
  MessageSquare,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  PlayCircle,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { VideoPlayer, type PlayerHandle } from "@/components/player/video-player";
import { ReadingPanel } from "@/components/sanskrit/reading-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/misc";
import { addBookmark, deleteBookmark, deleteNote, saveNote, setLessonCompleteAction, toggleSavedLesson } from "@/server/actions/student";
import type { VerseData } from "@/lib/scripture";
import { cn, formatDuration, formatTimestamp } from "@/lib/utils";

type CurriculumModule = { id: string; title: string; lessons: { id: string; title: string; durationSec: number; isPreview: boolean; locked: boolean; completed: boolean }[] };

export type WorkspaceProps = {
  course: { id: string; slug: string; title: string };
  lesson: { id: string; title: string; description: string | null; pronunciationNotes: string | null; durationSec: number };
  modules: CurriculumModule[];
  prev: { id: string; title: string } | null;
  next: { id: string; title: string; locked: boolean } | null;
  signedIn: boolean;
  canInteract: boolean; // enrolled/has access (preview viewers cannot save notes etc.)
  initial: {
    completed: boolean;
    saved: boolean;
    percent: number;
    bookmarks: { id: string; positionSec: number; label: string | null }[];
    notes: { id: string; positionSec: number | null; content: string; updatedAt: string }[];
  };
  resources: { id: string; title: string; type: string; sizeBytes: number | null }[];
  verses: VerseData[];
  favorites: string[];
  autoplayNext: boolean;
  defaultRate: number;
  threads: { id: string; title: string; replies: number; author: string; createdAt: string }[];
};

export function LessonWorkspace(p: WorkspaceProps) {
  const router = useRouter();
  const player = useRef<PlayerHandle>(null);
  const [time, setTime] = useState(0);
  const [completed, setCompleted] = useState(p.initial.completed);
  const [saved, setSaved] = useState(p.initial.saved);
  const [percent, setPercent] = useState(p.initial.percent);
  const [bookmarks, setBookmarks] = useState(p.initial.bookmarks);
  const [notes, setNotes] = useState(p.initial.notes);
  const [noteDraft, setNoteDraft] = useState("");
  const [sidebar, setSidebar] = useState(true);
  const [sideBySide, setSideBySide] = useState(false);
  const [pending, start] = useTransition();
  const hasTexts = p.verses.length > 0;
  const lessonHref = (id: string) => `/learn/${p.course.slug}/${id}`;

  const onProgress = (d: { percent: number; completed: boolean; certificate: { code: string } | null }) => {
    setPercent(d.percent);
    if (d.completed && !completed) {
      setCompleted(true);
      toast.success("Lesson completed ✓");
    }
    if (d.certificate) toast.success("Congratulations! Your certificate is ready.", { action: { label: "View", onClick: () => router.push("/certificates/mine") } });
  };

  const requireAccess = () => {
    if (!p.signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(lessonHref(p.lesson.id))}`);
      return false;
    }
    if (!p.canInteract) {
      toast.info("Enrol in this course to save notes, bookmarks and progress.");
      return false;
    }
    return true;
  };

  const toggleComplete = () =>
    requireAccess() &&
    start(async () => {
      const res = await setLessonCompleteAction(p.lesson.id, !completed);
      if (res.ok && res.data) {
        setCompleted(!completed);
        setPercent(res.data.percent);
        if (res.data.certificate) toast.success("Congratulations! Your certificate is ready.");
      } else if (!res.ok) toast.error(res.error);
    });

  const addBm = () =>
    requireAccess() &&
    start(async () => {
      const pos = Math.floor(player.current?.currentTime() ?? time);
      const res = await addBookmark({ lessonId: p.lesson.id, positionSec: pos });
      if (res.ok && res.data) {
        setBookmarks((b) => [...b, { id: res.data!.id, positionSec: pos, label: null }].sort((a, c) => a.positionSec - c.positionSec));
        toast.success(`Bookmarked at ${formatTimestamp(pos)}`);
      } else if (!res.ok) toast.error(res.error);
    });

  const addNote = () => {
    if (!requireAccess() || !noteDraft.trim()) return;
    start(async () => {
      const pos = Math.floor(player.current?.currentTime() ?? time);
      const res = await saveNote({ lessonId: p.lesson.id, positionSec: pos, content: noteDraft });
      if (res.ok && res.data) {
        setNotes((n) => [{ id: res.data!.id, positionSec: pos, content: noteDraft.trim(), updatedAt: new Date().toISOString() }, ...n]);
        setNoteDraft("");
        toast.success("Note saved");
      } else if (!res.ok) toast.error(res.error);
    });
  };

  const totalLessons = p.modules.reduce((s, m) => s + m.lessons.length, 0);
  const doneLessons = p.modules.reduce((s, m) => s + m.lessons.filter((l) => l.completed || (l.id === p.lesson.id && completed)).length, 0);

  const playerEl = (
    <VideoPlayer
      ref={player}
      lessonId={p.lesson.id}
      signedIn={p.signedIn}
      bookmarks={bookmarks}
      autoplayNext={p.autoplayNext}
      defaultRate={p.defaultRate}
      nextLesson={p.next && !p.next.locked ? { title: p.next.title, href: lessonHref(p.next.id) } : null}
      onTime={setTime}
      onProgress={onProgress}
      onNavigate={(href) => router.push(href)}
    />
  );

  return (
    <div className="flex min-h-dvh flex-col bg-ivory">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-sand bg-maroon-900 px-3 text-ivory sm:px-5">
        <Link href={`/courses/${p.course.slug}`} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm text-ivory/80 hover:bg-ivory/10 hover:text-ivory"><ChevronLeft className="size-4" /><span className="hidden sm:inline">Course</span></Link>
        <p className="min-w-0 flex-1 truncate font-display text-lg">{p.course.title}</p>
        {p.signedIn && p.canInteract ? (
          <div className="hidden w-48 items-center gap-2 md:flex">
            <Progress value={percent} className="bg-ivory/20" label="Course progress" />
            <span className="text-xs tabular-nums text-ivory/80">{percent}%</span>
          </div>
        ) : null}
        <button type="button" onClick={() => setSidebar((s) => !s)} className="hidden rounded-full p-2 hover:bg-ivory/10 lg:inline-flex cursor-pointer" aria-label={sidebar ? "Hide curriculum" : "Show curriculum"}>
          {sidebar ? <PanelRightClose className="size-5" /> : <PanelRightOpen className="size-5" />}
        </button>
      </header>

      <div className={cn("grid flex-1", sidebar && "lg:grid-cols-[1fr_360px]")}>
        <main className="min-w-0">
          <div className={cn("bg-ink", sideBySide && hasTexts ? "grid gap-0 xl:grid-cols-[1.25fr_1fr]" : "")}>
            <div className={cn("mx-auto w-full", !sideBySide && "max-w-6xl")}>{playerEl}</div>
            {sideBySide && hasTexts ? (
              <div className="max-h-[calc(56vw*0.5625)] overflow-y-auto bg-ivory p-4 xl:max-h-[min(60vh,40rem)]">
                <ReadingPanel verses={p.verses} currentTime={time} onSeek={(s) => player.current?.seek(s)} favorites={p.favorites} signedIn={p.signedIn} compact />
              </div>
            ) : null}
          </div>

          <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-3xl font-semibold leading-tight text-maroon-800">{p.lesson.title}</h1>
                <p className="mt-1 text-sm text-muted">{formatDuration(p.lesson.durationSec)} · Lesson {doneLessons}/{totalLessons} completed</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {hasTexts ? (
                  <Button variant={sideBySide ? "maroon" : "outline"} size="sm" onClick={() => setSideBySide((s) => !s)}><Columns2 />Read alongside</Button>
                ) : null}
                <Button variant="outline" size="sm" onClick={addBm} disabled={pending}><BookmarkPlus />Bookmark</Button>
                <Button
                  variant="outline"
                  size="sm"
                  aria-pressed={saved}
                  onClick={() =>
                    requireAccess() &&
                    start(async () => {
                      const r = await toggleSavedLesson(p.lesson.id);
                      if (r.ok && r.data) setSaved(r.data.saved);
                    })
                  }
                >
                  <Star className={cn(saved && "fill-gold-500 text-gold-500")} />{saved ? "Saved" : "Save"}
                </Button>
                <Button variant={completed ? "secondary" : "default"} size="sm" onClick={toggleComplete} disabled={pending}>
                  {completed ? <CheckCircle2 className="text-emerald-700" /> : <Circle />}
                  {completed ? "Completed" : "Mark complete"}
                </Button>
              </div>
            </div>

            <Tabs defaultValue={hasTexts ? "reading" : "overview"} className="mt-6">
              <TabsList className="flex-wrap">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                {hasTexts ? <TabsTrigger value="reading">Sanskrit text</TabsTrigger> : null}
                <TabsTrigger value="notes">Notes{notes.length ? ` (${notes.length})` : ""}</TabsTrigger>
                <TabsTrigger value="bookmarks">Bookmarks{bookmarks.length ? ` (${bookmarks.length})` : ""}</TabsTrigger>
                <TabsTrigger value="resources">Resources{p.resources.length ? ` (${p.resources.length})` : ""}</TabsTrigger>
                <TabsTrigger value="discuss">Discussion</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-5 space-y-5">
                {p.lesson.description ? <p className="whitespace-pre-line leading-relaxed text-charcoal/90">{p.lesson.description}</p> : <p className="text-sm text-muted">No description for this lesson.</p>}
                {p.lesson.pronunciationNotes ? (
                  <div className="rounded-xl border border-gold-400/40 bg-gold-300/15 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">Pronunciation notes</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{p.lesson.pronunciationNotes}</p>
                  </div>
                ) : null}
                <p className="text-xs text-muted">Keyboard: <kbd>space</kbd> play/pause · <kbd>j</kbd>/<kbd>l</kbd> ±10s · <kbd>f</kbd> fullscreen · <kbd>c</kbd> captions · <kbd>&lt;</kbd>/<kbd>&gt;</kbd> speed</p>
              </TabsContent>

              {hasTexts ? (
                <TabsContent value="reading" className="mt-3">
                  <ReadingPanel verses={p.verses} currentTime={time} onSeek={(s) => player.current?.seek(s)} favorites={p.favorites} signedIn={p.signedIn} />
                </TabsContent>
              ) : null}

              <TabsContent value="notes" className="mt-5 space-y-4">
                <div className="rounded-2xl border border-sand bg-parchment p-4">
                  <Textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder={`Write a note at ${formatTimestamp(time)}…`} maxLength={5000} />
                  <div className="mt-2 flex justify-end"><Button size="sm" onClick={addNote} disabled={pending || !noteDraft.trim()}><NotebookPen />Save note</Button></div>
                </div>
                {notes.map((n) => (
                  <NoteItem key={n.id} note={n} lessonId={p.lesson.id} onSeek={(s) => player.current?.seek(s)} onDelete={() => setNotes((all) => all.filter((x) => x.id !== n.id))} onUpdate={(c) => setNotes((all) => all.map((x) => (x.id === n.id ? { ...x, content: c } : x)))} />
                ))}
              </TabsContent>

              <TabsContent value="bookmarks" className="mt-5">
                {bookmarks.length === 0 ? (
                  <p className="text-sm text-muted">No bookmarks yet. Press “Bookmark” while watching to mark a moment.</p>
                ) : (
                  <ul className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
                    {bookmarks.map((b) => (
                      <li key={b.id} className="flex items-center gap-3 px-4 py-2.5">
                        <Bookmark className="size-4 text-gold-500" />
                        <button type="button" onClick={() => player.current?.seek(b.positionSec)} className="font-mono text-sm text-saffron-700 hover:underline cursor-pointer">{formatTimestamp(b.positionSec)}</button>
                        <span className="flex-1 text-sm">{b.label}</span>
                        <button type="button" aria-label="Delete bookmark" className="rounded p-1 text-muted hover:text-red-700 cursor-pointer" onClick={() => start(async () => { const r = await deleteBookmark(b.id); if (r.ok) setBookmarks((all) => all.filter((x) => x.id !== b.id)); })}><Trash2 className="size-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="resources" className="mt-5">
                {p.resources.length === 0 ? (
                  <p className="text-sm text-muted">No downloadable resources for this lesson.</p>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {p.resources.map((r) => (
                      <li key={r.id}>
                        <a href={p.canInteract ? `/api/resources/${r.id}` : undefined} onClick={(e) => { if (!p.canInteract) { e.preventDefault(); requireAccess(); } }} className="flex items-center gap-3 rounded-xl border border-sand bg-parchment p-4 hover:border-gold-400">
                          <FileText className="size-6 text-maroon-700" />
                          <span className="flex-1"><span className="block text-sm font-medium">{r.title}</span><span className="text-xs text-muted">{r.type}{r.sizeBytes ? ` · ${(r.sizeBytes / 1024 / 1024).toFixed(1)} MB` : ""}</span></span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="discuss" className="mt-5 space-y-3">
                {p.threads.length === 0 ? <p className="text-sm text-muted">No questions about this lesson yet.</p> : (
                  <ul className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
                    {p.threads.map((t) => (
                      <li key={t.id}><Link href={`/discussions/${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-cream"><MessageSquare className="size-4 text-gold-600" /><span className="flex-1 text-sm">{t.title}</span><span className="text-xs text-muted">{t.replies} replies · {t.author}</span></Link></li>
                    ))}
                  </ul>
                )}
                <Button asChild variant="outline"><Link href={`/courses/${p.course.slug}/discussions?lesson=${p.lesson.id}`}>Ask a question</Link></Button>
              </TabsContent>
            </Tabs>

            <div className="mt-10 flex items-center justify-between gap-3 border-t border-sand pt-6">
              {p.prev ? <Button asChild variant="outline"><Link href={lessonHref(p.prev.id)}><ChevronLeft /><span className="max-w-48 truncate">{p.prev.title}</span></Link></Button> : <span />}
              {p.next ? (
                p.next.locked ? <Button variant="outline" disabled><Lock />Next lesson locked</Button> : <Button asChild><Link href={lessonHref(p.next.id)}><span className="max-w-48 truncate">{p.next.title}</span><ChevronRight /></Link></Button>
              ) : percent === 100 ? (
                <Button asChild variant="gold"><Link href="/certificates/mine"><Award />View certificate</Link></Button>
              ) : null}
            </div>
          </div>
        </main>

        {/* Curriculum sidebar */}
        <aside className={cn("border-l border-sand bg-parchment lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto", !sidebar && "lg:hidden")}>
          <div className="border-b border-sand px-5 py-4">
            <p className="font-display text-xl text-maroon-800">Course content</p>
            <p className="text-xs text-muted">{doneLessons} of {totalLessons} lessons completed</p>
          </div>
          <nav aria-label="Curriculum">
            {p.modules.map((m, mi) => (
              <div key={m.id} className="border-b border-sand">
                <p className="bg-cream/60 px-5 py-2.5 text-sm font-semibold text-charcoal"><span className="mr-1.5 text-gold-600">{mi + 1}.</span>{m.title}</p>
                <ul>
                  {m.lessons.map((l) => {
                    const current = l.id === p.lesson.id;
                    const done = l.completed || (current && completed);
                    return (
                      <li key={l.id}>
                        {l.locked ? (
                          <span className="flex items-start gap-3 px-5 py-2.5 text-sm text-muted/70"><Lock className="mt-0.5 size-4 shrink-0" /><span className="flex-1">{l.title}</span></span>
                        ) : (
                          <Link href={lessonHref(l.id)} aria-current={current ? "page" : undefined} className={cn("flex items-start gap-3 px-5 py-2.5 text-sm transition-colors", current ? "bg-saffron-50 font-medium text-maroon-800 shadow-[inset_3px_0_0_var(--color-saffron-600)]" : "hover:bg-cream")}>
                            {done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" /> : current ? <PlayCircle className="mt-0.5 size-4 shrink-0 text-saffron-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted/50" />}
                            <span className="flex-1">{l.title}</span>
                            <span className="text-xs tabular-nums text-muted">{formatDuration(l.durationSec)}</span>
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}

function NoteItem({ note, lessonId, onSeek, onDelete, onUpdate }: { note: { id: string; positionSec: number | null; content: string; updatedAt: string }; lessonId: string; onSeek: (s: number) => void; onDelete: () => void; onUpdate: (c: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.content);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-2xl border border-sand bg-parchment p-4">
      <div className="mb-2 flex items-center gap-2 text-xs text-muted">
        {note.positionSec != null ? <button type="button" onClick={() => onSeek(note.positionSec!)} className="rounded-full bg-cream px-2 py-0.5 font-mono text-saffron-700 hover:bg-sand cursor-pointer">{formatTimestamp(note.positionSec)}</button> : null}
        <span>{new Date(note.updatedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</span>
        <span className="ml-auto flex gap-2">
          <button type="button" className="hover:text-charcoal cursor-pointer" onClick={() => setEditing((e) => !e)}>{editing ? "Cancel" : "Edit"}</button>
          <button type="button" className="hover:text-red-700 cursor-pointer" onClick={() => start(async () => { const r = await deleteNote(note.id); if (r.ok) onDelete(); })}>Delete</button>
        </span>
      </div>
      {editing ? (
        <>
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={5000} />
          <Button size="sm" className="mt-2" disabled={pending} onClick={() => start(async () => { const r = await saveNote({ id: note.id, lessonId, content: draft }); if (r.ok) { onUpdate(draft.trim()); setEditing(false); } else toast.error(r.error); })}>Save</Button>
        </>
      ) : (
        <p className="whitespace-pre-line text-sm leading-relaxed">{note.content}</p>
      )}
    </div>
  );
}
