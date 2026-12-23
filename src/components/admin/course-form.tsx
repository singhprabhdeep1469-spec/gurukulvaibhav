import type { Course } from "@prisma/client";
import { AdminForm } from "@/components/admin/admin-form";
import { UploadField } from "@/components/admin/upload-field";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { saveCourse } from "@/server/actions/admin/courses";

type Opt = { id: string; name: string };

export function CourseForm({ course, categories, instructors, selectedInstructors, videos }: { course?: Course | null; categories: Opt[]; instructors: Opt[]; selectedInstructors: string[]; videos: { id: string; title: string }[] }) {
  const c = course;
  const rupees = (p?: number | null) => (p ? (p / 100).toString() : "");
  return (
    <AdminForm action={saveCourse.bind(null, c?.id ?? null)} submitLabel={c ? "Save course" : "Create course"}>
      <section className="grid gap-4 rounded-2xl border border-sand bg-parchment p-5 md:grid-cols-2">
        <h2 className="font-display text-xl text-maroon-800 md:col-span-2">Basics</h2>
        <Field label="Title" htmlFor="title"><Input id="title" name="title" defaultValue={c?.title} required maxLength={160} /></Field>
        <Field label="Sanskrit title (Devanagari)" htmlFor="titleSanskrit"><Input id="titleSanskrit" name="titleSanskrit" defaultValue={c?.titleSanskrit ?? ""} className="sanskrit" /></Field>
        <Field label="URL slug" htmlFor="slug" hint="Leave blank to generate from the title."><Input id="slug" name="slug" defaultValue={c?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
        <Field label="Subtitle" htmlFor="subtitle"><Input id="subtitle" name="subtitle" defaultValue={c?.subtitle ?? ""} maxLength={240} /></Field>
        <Field label="Description" htmlFor="description" className="md:col-span-2" hint="Plain text; blank lines separate paragraphs."><Textarea id="description" name="description" defaultValue={c?.description} rows={6} required /></Field>
        <Field label="Category" htmlFor="categoryId"><Select id="categoryId" name="categoryId" defaultValue={c?.categoryId} required>{categories.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
        <Field label="Difficulty" htmlFor="level"><Select id="level" name="level" defaultValue={c?.level ?? "BEGINNER"}><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option><option value="ALL_LEVELS">All levels</option></Select></Field>
        <Field label="Language of instruction" htmlFor="language"><Input id="language" name="language" defaultValue={c?.language ?? "English"} required /></Field>
        <Field label="Tags" htmlFor="tags" hint="Comma separated — used by search."><Input id="tags" name="tags" defaultValue={c?.tags.join(", ")} /></Field>
        <Field label="Instructors" className="md:col-span-2">
          <div className="flex flex-wrap gap-x-5 gap-y-2">{instructors.map((i) => <label key={i.id} className="flex items-center gap-2 text-sm"><Checkbox name="instructorIds" value={i.id} defaultChecked={selectedInstructors.includes(i.id)} />{i.name}</label>)}</div>
        </Field>
        <Field label="Cover image" className="md:col-span-2" hint="16:9, at least 1280×720. Without an image a decorative cover is generated."><UploadField kind="cover" name="coverImage" defaultValue={c?.coverImage} accept="image/jpeg,image/png,image/webp" image /></Field>
        <Field label="Preview / trailer video" htmlFor="previewVideoId"><Select id="previewVideoId" name="previewVideoId" defaultValue={c?.previewVideoId ?? ""}><option value="">None</option>{videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}</Select></Field>
      </section>

      <section className="grid gap-4 rounded-2xl border border-sand bg-parchment p-5 md:grid-cols-2">
        <h2 className="font-display text-xl text-maroon-800 md:col-span-2">Learning outcomes</h2>
        <Field label="What students will learn" htmlFor="objectives" hint="One per line."><Textarea id="objectives" name="objectives" defaultValue={c?.objectives.join("\n")} rows={6} /></Field>
        <Field label="Prerequisites" htmlFor="prerequisites" hint="One per line."><Textarea id="prerequisites" name="prerequisites" defaultValue={c?.prerequisites.join("\n")} rows={6} /></Field>
      </section>

      <section className="grid gap-4 rounded-2xl border border-sand bg-parchment p-5 md:grid-cols-3">
        <h2 className="font-display text-xl text-maroon-800 md:col-span-3">Access & pricing</h2>
        <Field label="Access type" htmlFor="accessType"><Select id="accessType" name="accessType" defaultValue={c?.accessType ?? "FREE"}><option value="FREE">Free</option><option value="PAID">Paid (one-time purchase)</option><option value="SUBSCRIPTION">Members only</option></Select></Field>
        <Field label="Price (₹)" htmlFor="price" hint="For paid courses."><Input id="price" name="price" type="number" min={0} step="0.01" defaultValue={rupees(c?.price)} /></Field>
        <Field label="Compare-at price (₹)" htmlFor="compareAtPrice" hint="Optional strike-through price."><Input id="compareAtPrice" name="compareAtPrice" type="number" min={0} step="0.01" defaultValue={rupees(c?.compareAtPrice)} /></Field>
        <label className="flex items-center gap-2 text-sm md:col-span-3"><Checkbox name="includedInSubscription" defaultChecked={c?.includedInSubscription ?? true} />Included in All-Access membership</label>
      </section>

      <section className="grid gap-4 rounded-2xl border border-sand bg-parchment p-5 md:grid-cols-3">
        <h2 className="font-display text-xl text-maroon-800 md:col-span-3">Publishing & certificate</h2>
        <Field label="Status" htmlFor="status"><Select id="status" name="status" defaultValue={c?.status ?? "DRAFT"}><option value="DRAFT">Draft (hidden)</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></Select></Field>
        <Field label="Sort order" htmlFor="sortOrder" hint="Lower numbers appear first."><Input id="sortOrder" name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} /></Field>
        <Field label="Certificate at progress (%)" htmlFor="certificateMinProgress"><Input id="certificateMinProgress" name="certificateMinProgress" type="number" min={1} max={100} defaultValue={c?.certificateMinProgress ?? 100} /></Field>
        <label className="flex items-center gap-2 text-sm"><Checkbox name="isFeatured" defaultChecked={c?.isFeatured} />Feature on homepage</label>
        <label className="flex items-center gap-2 text-sm"><Checkbox name="isAnnounced" defaultChecked={c?.isAnnounced} />While a draft, list it as “coming soon”</label>
        <label className="flex items-center gap-2 text-sm"><Checkbox name="certificateEnabled" defaultChecked={c?.certificateEnabled ?? true} />Issue certificate of completion</label>
      </section>

      <section className="grid gap-4 rounded-2xl border border-sand bg-parchment p-5 md:grid-cols-2">
        <h2 className="font-display text-xl text-maroon-800 md:col-span-2">Search engines</h2>
        <Field label="SEO title" htmlFor="seoTitle"><Input id="seoTitle" name="seoTitle" defaultValue={c?.seoTitle ?? ""} maxLength={160} /></Field>
        <Field label="SEO description" htmlFor="seoDescription"><Textarea id="seoDescription" name="seoDescription" defaultValue={c?.seoDescription ?? ""} maxLength={320} rows={2} /></Field>
      </section>
    </AdminForm>
  );
}
