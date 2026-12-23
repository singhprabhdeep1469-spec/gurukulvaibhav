import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ICON_NAMES } from "@/components/brand/icon";
import { deletePath, savePath } from "@/server/actions/admin/site";

export const metadata = { title: "Learning paths" };

export default async function PathsAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermissionPage("content:manage");
  const { edit } = await searchParams;
  const [paths, courses] = await Promise.all([
    db.learningPath.findMany({ orderBy: { sortOrder: "asc" }, include: { courses: { orderBy: { sortOrder: "asc" }, include: { course: { select: { id: true, title: true } } } } } }),
    db.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const p = edit && edit !== "new" ? paths.find((x) => x.id === edit) : null;
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_460px]">
      <div>
        <AdminHeader title="Learning paths" description="Guided sequences of courses shown on the homepage." actions={<Button asChild><Link href="?edit=new"><Plus />New path</Link></Button>} />
        <ul className="space-y-3">
          {paths.map((x) => (
            <li key={x.id} className="rounded-2xl border border-sand bg-parchment p-4">
              <div className="flex items-center gap-2"><Link href={`?edit=${x.id}`} className="font-display text-xl text-maroon-800 hover:underline">{x.title}</Link>{!x.isPublished ? <Badge variant="muted">hidden</Badge> : null}<ActionButton size="sm" variant="ghost" className="ml-auto" aria-label="Delete" confirm="Delete this path?" action={deletePath.bind(null, x.id)}><Trash2 /></ActionButton></div>
              <ol className="mt-2 list-decimal pl-5 text-sm text-muted">{x.courses.map((c) => <li key={c.course.id}>{c.course.title}</li>)}</ol>
            </li>
          ))}
        </ul>
      </div>
      {edit ? (
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
          <AdminForm key={edit} action={savePath.bind(null, p?.id ?? null)} footer={<Link href="/admin/learning-paths" className="text-sm text-muted">Cancel</Link>}>
            <Field label="Title" htmlFor="t"><Input id="t" name="title" defaultValue={p?.title} required /></Field>
            <Field label="Slug" htmlFor="s"><Input id="s" name="slug" defaultValue={p?.slug} /></Field>
            <Field label="Description" htmlFor="d"><Textarea id="d" name="description" defaultValue={p?.description ?? ""} rows={3} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Icon" htmlFor="i"><Select id="i" name="icon" defaultValue={p?.icon ?? ""}><option value="">Default</option>{ICON_NAMES.map((n) => <option key={n}>{n}</option>)}</Select></Field>
              <Field label="Order" htmlFor="o"><Input id="o" name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} /></Field>
            </div>
            <p className="text-sm font-medium">Courses <span className="font-normal text-muted">— tick to include; the number sets the order</span></p>
            <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-sand bg-white/60 p-2">
              {[...(p?.courses.map((c) => c.course) ?? []), ...courses.filter((c) => !p?.courses.some((x) => x.course.id === c.id))].map((c) => {
                const idx = p?.courses.findIndex((x) => x.course.id === c.id) ?? -1;
                return <label key={c.id} className="flex items-center gap-2 text-sm"><Checkbox name="courseIds" value={c.id} defaultChecked={idx >= 0} /><input name={`order_${c.id}`} type="number" min={1} defaultValue={idx >= 0 ? idx + 1 : ""} aria-label={`Position of ${c.title}`} className="h-7 w-14 rounded border border-sand bg-white px-1 text-xs" />{c.title}</label>;
              })}
            </div>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={p?.isPublished ?? true} />Published</label>
          </AdminForm>
        </aside>
      ) : null}
    </div>
  );
}
