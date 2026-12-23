import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare, Pin, Lock } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { getCourseAccess } from "@/lib/access";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { NewThreadForm } from "@/components/discussion/forms";

export const metadata: Metadata = { title: "Course discussions", robots: { index: false } };

export default async function CourseDiscussionsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const [{ slug }, { lesson }] = await Promise.all([params, searchParams]);
  const course = await db.course.findUnique({ where: { slug } });
  if (!course || course.status !== "PUBLISHED") notFound();
  const user = await getCurrentUser();
  const access = await getCourseAccess(user, course);

  if (!access.canWatch) {
    return (
      <div className="container-page max-w-3xl py-16">
        <h1 className="font-display text-4xl text-maroon-800">{course.title} — Discussions</h1>
        <div className="mt-8" /><EmptyState icon={<MessageSquare />} title="Discussions are for enrolled students" body="Join this course to ask questions and learn alongside other students." action={<Button asChild><Link href={user ? `/courses/${slug}` : `/login?callbackUrl=/courses/${slug}/discussions`}>{user ? "View course" : "Sign in"}</Link></Button>} />
      </div>
    );
  }

  const [threads, lessons] = await Promise.all([
    db.discussionThread.findMany({
      where: { courseId: course.id, status: "PUBLISHED", ...(lesson ? { lessonId: lesson } : {}) },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: { user: { select: { name: true, image: true } }, lesson: { select: { title: true } }, _count: { select: { posts: { where: { status: "PUBLISHED" } } } } },
    }),
    db.lesson.findMany({ where: { courseId: course.id, status: "PUBLISHED" }, orderBy: [{ module: { sortOrder: "asc" } }, { sortOrder: "asc" }], select: { id: true, title: true } }),
  ]);
  const lessonTitle = lesson ? lessons.find((l) => l.id === lesson)?.title : null;

  return (
    <div className="container-page py-12">
      <Link href={`/courses/${slug}`} className="text-sm text-saffron-700 hover:underline">← {course.title}</Link>
      <h1 className="mt-2 font-display text-4xl font-semibold text-maroon-800">Discussions</h1>
      {lessonTitle ? <p className="mt-1 text-muted">Questions about <b>{lessonTitle}</b> · <Link className="text-saffron-700 hover:underline" href={`/courses/${slug}/discussions`}>show all</Link></p> : null}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {threads.length === 0 ? (
            <EmptyState icon={<MessageSquare />} title="No questions yet" body="Be the first to ask — your teacher and fellow students will reply." />
          ) : (
            <ul className="divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-parchment">
              {threads.map((t) => (
                <li key={t.id}>
                  <Link href={`/discussions/${t.id}`} className="flex gap-4 px-5 py-4 hover:bg-cream">
                    <Avatar src={t.user.image} name={t.user.name ?? "Student"} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-medium text-charcoal">{t.isPinned ? <Pin className="size-3.5 text-saffron-600" /> : null}{t.isLocked ? <Lock className="size-3.5 text-muted" /> : null}<span className="truncate">{t.title}</span></p>
                      <p className="mt-0.5 text-xs text-muted">{t.user.name ?? "Student"} · {t.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}{t.lesson ? ` · ${t.lesson.title}` : ""}</p>
                    </div>
                    <span className="flex items-center gap-1 self-center text-sm text-muted"><MessageSquare className="size-4" />{t._count.posts}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader><CardTitle>Ask a question</CardTitle></CardHeader>
          <CardContent><NewThreadForm courseId={course.id} lessons={lessons} defaultLessonId={lesson} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
