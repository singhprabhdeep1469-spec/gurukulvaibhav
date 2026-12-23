import type { LessonResource } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { ResourceUploadInputs } from "@/components/admin/resource-upload-inputs";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select } from "@/components/ui/input";
import { addResource, deleteResource } from "@/server/actions/admin/courses";

export function ResourceManager({ courseId, lessonId, resources }: { courseId: string; lessonId: string | null; resources: LessonResource[] }) {
  return (
    <div className="space-y-5">
      {resources.length ? (
        <ul className="divide-y divide-sand rounded-xl border border-sand bg-white/60">
          {resources.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Badge variant="outline">{r.type}</Badge>
              <span className="flex-1">{r.title}</span>
              <a className="text-xs text-saffron-700 hover:underline" href={`/api/resources/${r.id}`} target="_blank" rel="noreferrer">Open</a>
              <ActionButton size="sm" variant="ghost" aria-label={`Remove ${r.title}`} confirm="Remove this resource?" action={deleteResource.bind(null, r.id)}><Trash2 /></ActionButton>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No resources yet.</p>}
      <AdminForm action={addResource.bind(null, courseId, lessonId)} submitLabel="Add resource" resetOnSuccess className="grid gap-3 md:grid-cols-2">
        <Field label="Title" htmlFor={`rt-${lessonId ?? "c"}`}><Input id={`rt-${lessonId ?? "c"}`} name="title" required placeholder="e.g. Chant sheet (PDF)" /></Field>
        <Field label="Type" htmlFor={`rty-${lessonId ?? "c"}`}><Select id={`rty-${lessonId ?? "c"}`} name="type" defaultValue="PDF"><option>PDF</option><option>AUDIO</option><option>IMAGE</option><option>DOCUMENT</option><option>LINK</option></Select></Field>
        <ResourceUploadInputs />
        <label className="flex items-center gap-2 text-sm"><Checkbox name="isDownloadable" defaultChecked />Allow download</label>
      </AdminForm>
    </div>
  );
}
