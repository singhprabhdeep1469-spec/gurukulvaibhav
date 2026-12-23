import type { Lesson } from "@prisma/client";
import { AdminForm } from "@/components/admin/admin-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { saveLesson } from "@/server/actions/admin/courses";

type Opt = { id: string; label: string };

export function LessonForm({ courseId, lesson, modules, videos, sections, defaultModuleId }: { courseId: string; lesson?: Lesson | null; modules: Opt[]; videos: Opt[]; sections: Opt[]; defaultModuleId?: string }) {
  const l = lesson;
  return (
    <AdminForm action={saveLesson.bind(null, courseId, l?.id ?? null)} submitLabel={l ? "Save lesson" : "Create lesson"} className="grid gap-4 md:grid-cols-2">
      <Field label="Title" htmlFor="title"><Input id="title" name="title" defaultValue={l?.title} required maxLength={200} /></Field>
      <Field label="URL slug" htmlFor="slug" hint="Leave blank to generate."><Input id="slug" name="slug" defaultValue={l?.slug} /></Field>
      <Field label="Module" htmlFor="moduleId"><Select id="moduleId" name="moduleId" defaultValue={l?.moduleId ?? defaultModuleId}>{modules.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></Field>
      <Field label="Lesson type" htmlFor="type"><Select id="type" name="type" defaultValue={l?.type ?? "VIDEO"}><option value="VIDEO">Video</option><option value="AUDIO">Audio</option><option value="READING">Reading only</option></Select></Field>
      <Field label="Video" htmlFor="videoAssetId" hint="Upload new videos in the Video library."><Select id="videoAssetId" name="videoAssetId" defaultValue={l?.videoAssetId ?? ""}><option value="">— None —</option>{videos.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</Select></Field>
      <Field label="Duration (minutes)" htmlFor="durationMin" hint="Taken from the video automatically when known."><Input id="durationMin" name="durationMin" type="number" min={0} step="0.1" defaultValue={l ? Math.round((l.durationSec / 60) * 10) / 10 : ""} /></Field>
      <Field label="Scripture text shown in reading mode" htmlFor="textSectionId" className="md:col-span-2"><Select id="textSectionId" name="textSectionId" defaultValue={l?.textSectionId ?? ""}><option value="">— None —</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
      <Field label="Description" htmlFor="description" className="md:col-span-2"><Textarea id="description" name="description" defaultValue={l?.description ?? ""} rows={5} /></Field>
      <Field label="Pronunciation notes" htmlFor="pronunciationNotes" className="md:col-span-2"><Textarea id="pronunciationNotes" name="pronunciationNotes" defaultValue={l?.pronunciationNotes ?? ""} rows={3} /></Field>
      <Field label="Status" htmlFor="status"><Select id="status" name="status" defaultValue={l?.status ?? "PUBLISHED"}><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></Select></Field>
      <label className="flex items-center gap-2 self-end pb-2 text-sm"><Checkbox name="isPreview" defaultChecked={l?.isPreview} />Free preview (anyone can watch)</label>
    </AdminForm>
  );
}
