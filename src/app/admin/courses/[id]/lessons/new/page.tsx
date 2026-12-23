import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { lessonFormOptions } from "@/lib/admin-data";
import { AdminHeader } from "@/components/admin/admin-header";
import { LessonForm } from "@/components/admin/lesson-form";

export const metadata = { title: "New lesson" };

export default async function NewLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ module?: string }> }) {
  await requirePermissionPage("content:manage");
  const [{ id }, { module }] = await Promise.all([params, searchParams]);
  const course = await db.course.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!course) notFound();
  const opts = await lessonFormOptions(id);
  if (!opts.modules.length) return <p>Add a module to this course first.</p>;
  return (
    <div className="max-w-4xl">
      <AdminHeader title="New lesson" back={{ href: `/admin/courses/${id}`, label: course.title }} />
      <LessonForm courseId={id} defaultModuleId={module} {...opts} />
    </div>
  );
}
