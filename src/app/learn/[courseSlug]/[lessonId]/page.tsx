import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { getCourseAccess } from "@/lib/access";
import { getCourseBySlug } from "@/lib/course-queries";
import { lessonTexts, toVerseData } from "@/lib/scripture";
import { storage } from "@/lib/storage";
import { LessonWorkspace } from "@/components/player/lesson-workspace";

type Props = { params: Promise<{ courseSlug: string; lessonId: string }> };

export const metadata: Metadata = { robots: { index: false } };

export default async function LearnPage({ params }: Props) {
  const { courseSlug, lessonId } = await params;
  const [course, user] = await Promise.all([getCourseBySlug(courseSlug), getCurrentUser()]);
  if (!course) notFound();
  const lesson = await db.lesson.findFirst({ where: { id: lessonId, courseId: course.id }, include: { resources: { orderBy: { sortOrder: "asc" } } } });
  if (!lesson) notFound();

  const access = await getCourseAccess(user, course);
  const isStaff = access.reason === "staff";
  if (!isStaff && (course.status !== "PUBLISHED" || lesson.status !== "PUBLISHED")) notFound();
  const canWatch = access.canWatch || lesson.isPreview;
  if (!canWatch) {
    if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(`/learn/${courseSlug}/${lessonId}`)}`);
    redirect(`/courses/${courseSlug}?locked=1`);
  }

  const userId = user?.id;
  const [progress, bookmarks, notes, saved, texts, favorites, threads] = await Promise.all([
    userId ? db.lessonProgress.findMany({ where: { userId, courseId: course.id }, select: { lessonId: true, completed: true } }) : [],
    userId ? db.bookmark.findMany({ where: { userId, lessonId }, orderBy: { positionSec: "asc" } }) : [],
    userId ? db.note.findMany({ where: { userId, lessonId }, orderBy: { updatedAt: "desc" } }) : [],
    userId ? db.savedLesson.findUnique({ where: { userId_lessonId: { userId, lessonId } } }) : null,
    lessonTexts(lesson),
    userId ? db.favoriteText.findMany({ where: { userId }, select: { textId: true } }) : [],
    db.discussionThread.findMany({ where: { courseId: course.id, lessonId, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } }, _count: { select: { posts: true } } } }),
  ]);
  if (user && access.canWatch && !access.enrollment && !isStaff) {
    // first visit to a free / membership course → enrol so progress is tracked
    const { ensureEnrollment } = await import("@/lib/access");
    await ensureEnrollment(user.id, course.id, access.reason);
  }
  if (user && access.enrollment) {
    await db.enrollment.update({ where: { id: access.enrollment.id }, data: { lastLessonId: lessonId, lastAccessedAt: new Date() } });
  }

  const completedSet = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const flat = course.modules.flatMap((m) => m.lessons);
  const idx = flat.findIndex((l) => l.id === lessonId);
  const locked = (l: { isPreview: boolean }) => !access.canWatch && !l.isPreview;
  const prev = idx > 0 ? flat[idx - 1]! : null;
  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1]! : null;
  const verses = await Promise.all(texts.map(async (t) => toVerseData(t, t.audioStorageKey ? await storage().signedDownloadUrl(t.audioStorageKey, 3600) : null)));

  return (
    <LessonWorkspace
      course={{ id: course.id, slug: course.slug, title: course.title }}
      lesson={{ id: lesson.id, title: lesson.title, description: lesson.description, pronunciationNotes: lesson.pronunciationNotes, durationSec: lesson.durationSec }}
      modules={course.modules.map((m) => ({ id: m.id, title: m.title, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, durationSec: l.durationSec, isPreview: l.isPreview, locked: locked(l), completed: completedSet.has(l.id) })) }))}
      prev={prev ? { id: prev.id, title: prev.title } : null}
      next={next ? { id: next.id, title: next.title, locked: locked(next) } : null}
      signedIn={Boolean(user)}
      canInteract={Boolean(user) && access.canWatch}
      initial={{
        completed: completedSet.has(lessonId),
        saved: Boolean(saved),
        percent: access.enrollment?.progressPercent ?? 0,
        bookmarks: bookmarks.map((b) => ({ id: b.id, positionSec: b.positionSec, label: b.label })),
        notes: notes.map((n) => ({ id: n.id, positionSec: n.positionSec, content: n.content, updatedAt: n.updatedAt.toISOString() })),
      }}
      resources={lesson.resources.map((r) => ({ id: r.id, title: r.title, type: r.type, sizeBytes: r.sizeBytes }))}
      verses={verses}
      favorites={favorites.map((f) => f.textId)}
      autoplayNext={user?.profile?.autoplayNext ?? true}
      defaultRate={user?.profile?.defaultPlaybackRate ?? 1}
      threads={threads.map((t) => ({ id: t.id, title: t.title, replies: t._count.posts, author: t.user.name ?? "Student", createdAt: t.createdAt.toISOString() }))}
    />
  );
}
