import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { lessonFormOptions } from "@/lib/admin-data";
import { AdminHeader } from "@/components/admin/admin-header";
import { LessonForm } from "@/components/admin/lesson-form";
import { ResourceManager } from "@/components/admin/resource-manager";
import { ActionButton } from "@/components/admin/action-button";
import { Button } from "@/components/ui/button";
import { deleteLesson } from "@/server/actions/admin/courses";

export const metadata = { title: "Edit lesson" };

export default async function EditLessonPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  await requirePermissionPage("content:manage");
  const { id, lessonId } = await params;
  const lesson = await db.lesson.findFirst({ where: { id: lessonId, courseId: id }, include: { course: { select: { title: true, slug: true } }, resources: { orderBy: { sortOrder: "asc" } }, videoAsset: true } });
  if (!lesson) notFound();
  const opts = await lessonFormOptions(id);
  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader
        title={lesson.title}
        back={{ href: `/admin/courses/${id}`, label: lesson.course.title }}
        actions={
          <>
            <Button asChild size="sm" variant="outline"><Link href={`/learn/${lesson.course.slug}/${lesson.id}`} target="_blank"><ExternalLink />Open in player</Link></Button>
            {lesson.videoAsset ? <Button asChild size="sm" variant="outline"><Link href={`/admin/videos/${lesson.videoAsset.id}`}>Video settings</Link></Button> : null}
            <ActionButton size="sm" variant="destructive" confirm="Delete this lesson? Student progress for it will be removed." action={deleteLesson.bind(null, lesson.id)}><Trash2 />Delete</ActionButton>
          </>
        }
      />
      <LessonForm courseId={id} lesson={lesson} {...opts} />
      <section className="rounded-2xl border border-sand bg-parchment p-5">
        <h2 className="mb-3 font-display text-xl text-maroon-800">Lesson resources</h2>
        <ResourceManager courseId={id} lessonId={lesson.id} resources={lesson.resources} />
      </section>
    </div>
  );
}
