import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, FileText, Plus, Trash2, Video } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { courseFormOptions } from "@/lib/admin-data";
import { AdminHeader } from "@/components/admin/admin-header";
import { CourseForm } from "@/components/admin/course-form";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { ResourceManager } from "@/components/admin/resource-manager";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Input } from "@/components/ui/input";
import { deleteCourse, deleteModule, duplicateCourse, moveLesson, moveModule, saveModule } from "@/server/actions/admin/courses";
import { cn, formatDuration } from "@/lib/utils";

export const metadata = { title: "Edit course" };

const TABS = [
  { id: "curriculum", label: "Curriculum" },
  { id: "details", label: "Details & pricing" },
  { id: "resources", label: "Course resources" },
];

const VIDEO_BADGE = { READY: "success", PROCESSING: "gold", WAITING_UPLOAD: "muted", ERRORED: "danger" } as const;

export default async function EditCoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requirePermissionPage("content:manage");
  const [{ id }, { tab = "curriculum" }] = await Promise.all([params, searchParams]);
  const course = await db.course.findUnique({
    where: { id },
    include: {
      instructors: { select: { instructorId: true }, orderBy: { sortOrder: "asc" } },
      modules: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { lessons: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { videoAsset: { select: { status: true } }, _count: { select: { resources: true } } } } } },
      resources: { where: { lessonId: null }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!course) notFound();

  return (
    <div className="max-w-5xl">
      <AdminHeader
        title={course.title}
        back={{ href: "/admin/courses", label: "Courses" }}
        description={`${course.lessonCount} published lessons · ${formatDuration(course.totalDurationSec)} · ${course.status.toLowerCase()}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href={`/courses/${course.slug}`} target="_blank"><ExternalLink />View</Link></Button>
            <ActionButton size="sm" variant="outline" action={duplicateCourse.bind(null, course.id)}><Copy />Duplicate</ActionButton>
            <ActionButton size="sm" variant="destructive" action={deleteCourse.bind(null, course.id)} confirm="Delete this course? Courses with students are archived instead."><Trash2 />Delete</ActionButton>
          </>
        }
      />
      <nav className="mb-6 flex gap-1 border-b border-sand" aria-label="Course sections">
        {TABS.map((t) => (
          <Link key={t.id} href={`?tab=${t.id}`} aria-current={tab === t.id ? "page" : undefined} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === t.id ? "border-saffron-600 font-medium text-maroon-800" : "border-transparent text-muted hover:text-charcoal")}>{t.label}</Link>
        ))}
      </nav>

      {tab === "details" ? <CourseForm course={course} selectedInstructors={course.instructors.map((i) => i.instructorId)} {...await courseFormOptions()} /> : null}

      {tab === "resources" ? (
        <div className="rounded-2xl border border-sand bg-parchment p-5">
          <p className="mb-4 text-sm text-muted">Course-wide downloads (study guides, chant sheets). Lesson-specific files are added in each lesson.</p>
          <ResourceManager courseId={course.id} lessonId={null} resources={course.resources} />
        </div>
      ) : null}

      {tab === "curriculum" ? (
        <div className="space-y-5">
          {course.modules.length === 0 ? <p className="rounded-xl bg-cream p-4 text-sm">No modules yet. Add the first module below, then add lessons to it.</p> : null}
          {course.modules.map((m, mi) => (
            <section key={m.id} className="overflow-hidden rounded-2xl border border-sand bg-parchment">
              <header className="flex flex-wrap items-center gap-2 border-b border-sand bg-cream/60 px-4 py-3">
                <span className="text-xs font-semibold text-muted">Module {mi + 1}</span>
                <AdminForm action={saveModule.bind(null, course.id, m.id)} submitLabel="Rename" compact className="flex flex-1 flex-wrap items-center gap-2 space-y-0">
                  <Input name="title" defaultValue={m.title} aria-label="Module title" className="h-9 min-w-56 flex-1" />
                  <input type="hidden" name="description" value={m.description ?? ""} />
                </AdminForm>
                <ActionButton size="sm" variant="ghost" aria-label="Move module up" disabled={mi === 0} action={moveModule.bind(null, m.id, "up")}><ArrowUp /></ActionButton>
                <ActionButton size="sm" variant="ghost" aria-label="Move module down" disabled={mi === course.modules.length - 1} action={moveModule.bind(null, m.id, "down")}><ArrowDown /></ActionButton>
                <ActionButton size="sm" variant="ghost" aria-label="Delete module" action={deleteModule.bind(null, m.id)} confirm="Delete this empty module?"><Trash2 /></ActionButton>
              </header>
              <ol>
                {m.lessons.map((l, li) => (
                  <li key={l.id} className="flex items-center gap-3 border-b border-sand/70 px-4 py-2.5 text-sm last:border-0">
                    <span className="w-6 text-right text-xs text-muted">{li + 1}</span>
                    {l.type === "READING" ? <FileText className="size-4 text-muted" /> : <Video className="size-4 text-muted" />}
                    <Link href={`/admin/courses/${course.id}/lessons/${l.id}`} className="min-w-0 flex-1 truncate hover:underline">{l.title}</Link>
                    {l.isPreview ? <Badge variant="gold"><Eye className="size-3" />Preview</Badge> : null}
                    {l.status !== "PUBLISHED" ? <Badge variant="muted">{l.status.toLowerCase()}</Badge> : null}
                    {l.videoAsset ? <Badge variant={VIDEO_BADGE[l.videoAsset.status]}>{l.videoAsset.status.toLowerCase().replace("_", " ")}</Badge> : l.type === "VIDEO" ? <Badge variant="danger">no video</Badge> : null}
                    {l._count.resources ? <span className="text-xs text-muted">{l._count.resources} files</span> : null}
                    <span className="w-14 text-right text-xs text-muted">{formatDuration(l.durationSec)}</span>
                    <ActionButton size="sm" variant="ghost" aria-label="Move lesson up" disabled={li === 0} action={moveLesson.bind(null, l.id, "up")}><ArrowUp /></ActionButton>
                    <ActionButton size="sm" variant="ghost" aria-label="Move lesson down" disabled={li === m.lessons.length - 1} action={moveLesson.bind(null, l.id, "down")}><ArrowDown /></ActionButton>
                  </li>
                ))}
              </ol>
              <div className="px-4 py-3"><Button asChild size="sm" variant="outline"><Link href={`/admin/courses/${course.id}/lessons/new?module=${m.id}`}><Plus />Add lesson</Link></Button></div>
            </section>
          ))}
          <section className="rounded-2xl border border-dashed border-gold-400 p-4">
            <h2 className="mb-3 font-display text-xl text-maroon-800">Add a module</h2>
            <AdminForm action={saveModule.bind(null, course.id, null)} submitLabel="Add module" resetOnSuccess className="flex flex-wrap items-start gap-2 space-y-0">
              <Input name="title" placeholder="e.g. Anuvaka 1 — Salutations" aria-label="New module title" className="min-w-72 flex-1" required />
            </AdminForm>
          </section>
        </div>
      ) : null}
    </div>
  );
}
