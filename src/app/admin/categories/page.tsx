import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { UploadField } from "@/components/admin/upload-field";
import { Button } from "@/components/ui/button";
import { Badge, Table } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { ICON_NAMES } from "@/components/brand/icon";
import { deleteCategory, saveCategory } from "@/server/actions/admin/taxonomy";

export const metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermissionPage("content:manage");
  const { edit } = await searchParams;
  const categories = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { parent: { select: { name: true } }, _count: { select: { courses: true } } } });
  const current = edit && edit !== "new" ? categories.find((c) => c.id === edit) : null;
  const showForm = edit === "new" || Boolean(current);
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
      <div>
        <AdminHeader title="Categories" description="Organise courses into traditions and subjects." actions={<Button asChild><Link href="?edit=new"><Plus />New category</Link></Button>} />
        <Table>
          <thead><tr><th>Name</th><th>Parent</th><th>Courses</th><th>Order</th><th>Visible</th><th /></tr></thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td><Link href={`?edit=${c.id}`} className="font-medium text-maroon-800 hover:underline">{c.name}</Link> {c.nameSanskrit ? <span className="sanskrit text-muted">{c.nameSanskrit}</span> : null}</td>
                <td>{c.parent?.name ?? "—"}</td>
                <td>{c._count.courses}</td>
                <td>{c.sortOrder}</td>
                <td>{c.isPublished ? <Badge variant="success">yes</Badge> : <Badge variant="muted">hidden</Badge>}</td>
                <td><ActionButton size="sm" variant="ghost" aria-label={`Delete ${c.name}`} confirm={`Delete category "${c.name}"?`} action={deleteCategory.bind(null, c.id)}><Trash2 /></ActionButton></td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      {showForm ? (
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5 xl:sticky xl:top-20">
          <h2 className="mb-4 font-display text-2xl text-maroon-800">{current ? `Edit ${current.name}` : "New category"}</h2>
          <AdminForm key={current?.id ?? "new"} action={saveCategory.bind(null, current?.id ?? null)} footer={<Link href="/admin/categories" className="text-sm text-muted hover:underline">Cancel</Link>}>
            <Field label="Name" htmlFor="name"><Input id="name" name="name" defaultValue={current?.name} required /></Field>
            <Field label="Sanskrit name" htmlFor="nameSanskrit"><Input id="nameSanskrit" name="nameSanskrit" defaultValue={current?.nameSanskrit ?? ""} className="sanskrit" /></Field>
            <Field label="Slug" htmlFor="slug" hint="Blank = generate from name."><Input id="slug" name="slug" defaultValue={current?.slug} /></Field>
            <Field label="Description" htmlFor="description"><Textarea id="description" name="description" defaultValue={current?.description ?? ""} rows={3} /></Field>
            <Field label="Parent category" htmlFor="parentId"><Select id="parentId" name="parentId" defaultValue={current?.parentId ?? ""}><option value="">— Top level —</option>{categories.filter((c) => c.id !== current?.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Icon" htmlFor="icon"><Select id="icon" name="icon" defaultValue={current?.icon ?? ""}><option value="">Default</option>{ICON_NAMES.map((n) => <option key={n}>{n}</option>)}</Select></Field>
              <Field label="Accent colour" htmlFor="accentColor"><Input id="accentColor" name="accentColor" defaultValue={current?.accentColor ?? ""} placeholder="#b45309" /></Field>
              <Field label="Sort order" htmlFor="sortOrder"><Input id="sortOrder" name="sortOrder" type="number" defaultValue={current?.sortOrder ?? 0} /></Field>
            </div>
            <Field label="Cover image"><UploadField kind="category" name="coverImage" defaultValue={current?.coverImage} accept="image/*" image /></Field>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={current?.isPublished ?? true} />Visible on website</label>
          </AdminForm>
        </aside>
      ) : null}
    </div>
  );
}
