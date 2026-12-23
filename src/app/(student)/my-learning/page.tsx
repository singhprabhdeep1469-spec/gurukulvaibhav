import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { courseCardInclude } from "@/lib/search";
import { CourseCover } from "@/components/course/course-cover";
import { Badge, EmptyState, Progress } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "My learning" };

export default async function MyLearningPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const user = await requireUser("/my-learning");
  const filter = (await searchParams).filter;
  const enrollments = await db.enrollment.findMany({
    where: { userId: user.id, ...(filter === "completed" ? { completedAt: { not: null } } : filter === "active" ? { completedAt: null } : {}) },
    orderBy: [{ lastAccessedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    include: { course: { include: courseCardInclude } },
  });
  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">My learning</h1>
      <div className="mt-4 flex gap-2 text-sm">
        {[["", "All"], ["active", "In progress"], ["completed", "Completed"]].map(([v, l]) => (
          <Link key={v} href={v ? `/my-learning?filter=${v}` : "/my-learning"} className={`rounded-full px-3.5 py-1.5 ${filter === v || (!filter && !v) ? "bg-maroon-700 text-ivory" : "bg-cream hover:bg-sand"}`}>{l}</Link>
        ))}
      </div>
      {enrollments.length === 0 ? (
        <div className="mt-8"><EmptyState icon={<BookOpen />} title="No courses here yet" action={<Button asChild><Link href="/courses">Browse courses</Link></Button>} /></div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {enrollments.map((e) => {
            const expired = e.expiresAt && e.expiresAt < new Date();
            return (
              <Link key={e.id} href={e.lastLessonId ? `/learn/${e.course.slug}/${e.lastLessonId}` : `/courses/${e.course.slug}`} className="group overflow-hidden rounded-2xl border border-sand bg-parchment transition hover:border-gold-400">
                <CourseCover title={e.course.title} titleSanskrit={e.course.titleSanskrit} image={e.course.coverImage} seed={e.course.slug} />
                <div className="p-5">
                  <div className="flex gap-2">{e.completedAt ? <Badge variant="success">Completed</Badge> : null}{expired ? <Badge variant="danger">Access expired</Badge> : null}</div>
                  <h2 className="mt-2 font-display text-xl text-maroon-800">{e.course.title}</h2>
                  <p className="text-xs text-muted">{e.course.lessonCount} lessons · {formatDuration(e.course.totalDurationSec)}</p>
                  <Progress value={e.progressPercent} className="mt-4" />
                  <p className="mt-1 text-xs text-muted">{e.progressPercent}% complete{e.lastAccessedAt ? ` · last opened ${e.lastAccessedAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}` : ""}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
