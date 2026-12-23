import type { Metadata } from "next";
import Link from "next/link";
import { Award, Bookmark, Clock, Flame, NotebookPen, PlayCircle, Star, Target } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getDashboard } from "@/lib/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, Progress } from "@/components/ui/misc";
import { CourseCard } from "@/components/course/course-card";
import { CourseCover } from "@/components/course/course-cover";
import { cn, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Suprabhatam" : h < 17 ? "Namaste" : "Shubha sandhya";
}

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const d = await getDashboard(user.id, user.profile?.timezone ?? "Asia/Kolkata");
  const cont = d.inProgress[0];
  const goalPct = Math.min(100, Math.round((d.todayMinutes / d.goalMinutes) * 100));
  const stats = [
    { label: "Learning hours", value: d.totalHours.toFixed(1), icon: Clock },
    { label: "Day streak", value: d.streak, icon: Flame, sub: `Best ${d.longestStreak}` },
    { label: "Courses enrolled", value: d.enrollments.length, icon: PlayCircle, sub: `${d.completedCount} completed` },
    { label: "Certificates", value: d.certificates, icon: Award },
  ];
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{greeting()}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-maroon-800 md:text-5xl">Welcome back, {user.name?.split(" ")[0] ?? "learner"}</h1>
          <p className="mt-1 text-muted">Continue where you left off and keep your practice steady.</p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <s.icon className="size-5 text-gold-600" />
            <p className="mt-3 font-display text-4xl text-maroon-800">{s.value}</p>
            <p className="text-sm text-muted">{s.label}{s.sub ? <span className="block text-xs">{s.sub}</span> : null}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          {cont ? (
            <div className="grid sm:grid-cols-[240px_1fr]">
              <CourseCover title={cont.course.title} titleSanskrit={cont.course.titleSanskrit} image={cont.course.coverImage} seed={cont.course.slug} className="h-full sm:aspect-auto" />
              <div className="p-6">
                <p className="eyebrow">Continue learning</p>
                <h2 className="mt-1 font-display text-2xl text-maroon-800">{cont.course.title}</h2>
                <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-muted"><span>Progress</span><span>{cont.progressPercent}%</span></div><Progress value={cont.progressPercent} /></div>
                <Button asChild className="mt-5"><Link href={cont.lastLessonId ? `/learn/${cont.course.slug}/${cont.lastLessonId}` : `/courses/${cont.course.slug}`}><PlayCircle />Resume</Link></Button>
              </div>
            </div>
          ) : (
            <EmptyState title="Start your first course" body="Free courses are a wonderful place to begin." action={<Button asChild><Link href="/courses?price=free">Browse free courses</Link></Button>} />
          )}
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-saffron-600" />Today&apos;s practice</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted"><b className="text-charcoal">{d.todayMinutes}</b> of {d.goalMinutes} minutes</p>
            <Progress value={goalPct} className="mt-2" />
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">Last 4 weeks</p>
            <div className="mt-2 grid grid-cols-14 gap-1" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
              {d.strip.map((s) => {
                const m = s.seconds / 60;
                return <span key={s.date} title={`${s.date}: ${Math.round(m)} min`} className={cn("aspect-square rounded-[3px]", m === 0 ? "bg-sand/60" : m < 10 ? "bg-saffron-200" : m < 30 ? "bg-saffron-400" : "bg-saffron-700")} />;
              })}
            </div>
            <p className="mt-3 text-xs text-muted">Change your daily goal in <Link href="/account" className="underline">settings</Link>.</p>
          </CardContent>
        </Card>
      </div>

      {d.inProgress.length > 1 ? (
        <section>
          <h2 className="mb-4 font-display text-2xl text-maroon-800">Enrolled courses</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {d.inProgress.slice(1, 5).map((e) => (
              <Link key={e.id} href={e.lastLessonId ? `/learn/${e.course.slug}/${e.lastLessonId}` : `/courses/${e.course.slug}`} className="flex items-center gap-4 rounded-2xl border border-sand bg-parchment p-4 hover:border-gold-400">
                <div className="w-28 shrink-0 overflow-hidden rounded-lg"><CourseCover title={e.course.title} image={e.course.coverImage} className="h-16 px-0 text-center text-xs before:hidden after:hidden [&_.leaf-rule]:border-0 [&_span]:text-xs [&_span]:leading-tight" /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{e.course.title}</p>
                  <Progress value={e.progressPercent} className="mt-2" />
                  <p className="mt-1 text-xs text-muted">{e.progressPercent}% complete</p>
                </div>
              </Link>
            ))}
          </div>
          <Link href="/my-learning" className="mt-3 inline-block text-sm text-saffron-700">See all my courses →</Link>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recently watched</CardTitle></CardHeader>
          <CardContent>
            {d.recent.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
              <ul className="divide-y divide-sand">
                {d.recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/learn/${r.course.slug}/${r.lesson.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-maroon-700">
                      <PlayCircle className={cn("size-4 shrink-0", r.completed ? "text-emerald-700" : "text-saffron-600")} />
                      <span className="min-w-0 flex-1"><span className="block truncate">{r.lesson.title}</span><span className="block truncate text-xs text-muted">{r.course.title}</span></span>
                      <span className="text-xs text-muted">{r.completed ? "Done" : formatDuration(r.positionSec)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Your library</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            {[{ href: "/bookmarks", label: "Saved lessons", n: d.saved, icon: Star }, { href: "/bookmarks#bookmarks", label: "Bookmarks", n: d.bookmarks, icon: Bookmark }, { href: "/notes", label: "Notes", n: d.notes, icon: NotebookPen }].map((x) => (
              <Link key={x.label} href={x.href} className="rounded-xl bg-cream/70 p-4 text-center hover:bg-cream">
                <x.icon className="mx-auto size-5 text-gold-600" />
                <p className="mt-2 font-display text-3xl text-maroon-800">{x.n}</p>
                <p className="text-xs text-muted">{x.label}</p>
              </Link>
            ))}
            {d.announcements.length ? (
              <div className="col-span-3 mt-2 rounded-xl border border-gold-400/40 bg-gold-300/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">Announcements</p>
                {d.announcements.map((a) => <div key={a.id} className="mt-2"><p className="text-sm font-medium">{a.title}</p><p className="line-clamp-2 text-xs text-muted">{a.body}</p></div>)}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {d.wishlist.length ? (
        <section>
          <h2 className="mb-4 font-display text-2xl text-maroon-800">Your wishlist</h2>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{d.wishlist.map((w) => <CourseCard key={w.courseId} course={w.course} />)}</div>
        </section>
      ) : null}

      {d.recommended.length ? (
        <section>
          <h2 className="mb-4 font-display text-2xl text-maroon-800">Recommended for you</h2>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{d.recommended.map((c) => <CourseCard key={c.id} course={c} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
