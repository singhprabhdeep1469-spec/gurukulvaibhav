import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { UploadField } from "@/components/admin/upload-field";
import { Button } from "@/components/ui/button";
import { Badge, Stars } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { deleteTestimonial, saveTestimonial } from "@/server/actions/admin/site";

export const metadata = { title: "Testimonials" };

export default async function TestimonialsAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermissionPage("site:manage");
  const { edit } = await searchParams;
  const [items, courses] = await Promise.all([db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }), db.course.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } })]);
  const t = edit && edit !== "new" ? items.find((x) => x.id === edit) : null;
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
      <div>
        <AdminHeader title="Testimonials" description="Publish only genuine student feedback, with their permission." actions={<Button asChild><Link href="?edit=new"><Plus />New</Link></Button>} />
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((x) => (
            <li key={x.id} className="rounded-2xl border border-sand bg-parchment p-4">
              <div className="flex items-center gap-2"><Link href={`?edit=${x.id}`} className="font-medium text-maroon-800 hover:underline">{x.name}</Link><Stars value={x.rating} />{!x.isPublished ? <Badge variant="muted">hidden</Badge> : null}<ActionButton size="sm" variant="ghost" className="ml-auto" aria-label="Delete" confirm="Delete testimonial?" action={deleteTestimonial.bind(null, x.id)}><Trash2 /></ActionButton></div>
              <p className="mt-2 line-clamp-3 text-sm italic text-muted">“{x.quote}”</p>
            </li>
          ))}
        </ul>
      </div>
      {edit ? (
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
          <h2 className="mb-3 font-display text-xl text-maroon-800">{t ? "Edit testimonial" : "New testimonial"}</h2>
          <AdminForm key={edit} action={saveTestimonial.bind(null, t?.id ?? null)} footer={<Link href="/admin/testimonials" className="text-sm text-muted">Cancel</Link>}>
            <Field label="Name" htmlFor="n"><Input id="n" name="name" defaultValue={t?.name} required /></Field>
            <Field label="Location" htmlFor="l"><Input id="l" name="location" defaultValue={t?.location ?? ""} /></Field>
            <Field label="Quote" htmlFor="q"><Textarea id="q" name="quote" defaultValue={t?.quote} rows={4} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rating" htmlFor="r"><Input id="r" name="rating" type="number" min={1} max={5} defaultValue={t?.rating ?? 5} /></Field>
              <Field label="Order" htmlFor="o"><Input id="o" name="sortOrder" type="number" defaultValue={t?.sortOrder ?? 0} /></Field>
            </div>
            <Field label="Course" htmlFor="c"><Select id="c" name="courseId" defaultValue={t?.courseId ?? ""}><option value="">—</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
            <Field label="Photo"><UploadField kind="site" name="avatarUrl" defaultValue={t?.avatarUrl} accept="image/*" image /></Field>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={t?.isPublished ?? true} />Show on website</label>
          </AdminForm>
        </aside>
      ) : null}
    </div>
  );
}
