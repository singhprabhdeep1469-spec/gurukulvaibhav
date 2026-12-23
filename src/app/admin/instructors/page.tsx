import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { UploadField } from "@/components/admin/upload-field";
import { Button } from "@/components/ui/button";
import { Avatar, Badge, Table } from "@/components/ui/misc";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/input";
import { deleteInstructor, saveInstructor } from "@/server/actions/admin/taxonomy";

export const metadata = { title: "Instructors" };

export default async function InstructorsAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermissionPage("instructors:manage");
  const { edit } = await searchParams;
  const list = await db.instructor.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { user: { select: { email: true } }, _count: { select: { courses: true } } } });
  const current = edit && edit !== "new" ? list.find((i) => i.id === edit) : null;
  const showForm = edit === "new" || Boolean(current);
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_460px]">
      <div>
        <AdminHeader title="Instructors" description="Teacher profiles shown on courses and the Teachers page." actions={<Button asChild><Link href="?edit=new"><Plus />New instructor</Link></Button>} />
        <Table>
          <thead><tr><th>Name</th><th>Courses</th><th>Login</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id}>
                <td><Link href={`?edit=${i.id}`} className="flex items-center gap-3 font-medium text-maroon-800 hover:underline"><Avatar src={i.photoUrl} name={i.name} className="size-8" />{i.name}</Link></td>
                <td>{i._count.courses}</td>
                <td className="text-xs">{i.user?.email ?? "—"}</td>
                <td>{i.isActive ? <Badge variant="success">active</Badge> : <Badge variant="muted">hidden</Badge>}{i.isFeatured ? <Badge variant="gold" className="ml-1">featured</Badge> : null}</td>
                <td><ActionButton size="sm" variant="ghost" aria-label={`Delete ${i.name}`} confirm={`Delete ${i.name}?`} action={deleteInstructor.bind(null, i.id)}><Trash2 /></ActionButton></td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      {showForm ? (
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5 xl:sticky xl:top-20">
          <h2 className="mb-4 font-display text-2xl text-maroon-800">{current ? `Edit ${current.name}` : "New instructor"}</h2>
          <AdminForm key={current?.id ?? "new"} action={saveInstructor.bind(null, current?.id ?? null)} footer={<Link href="/admin/instructors" className="text-sm text-muted hover:underline">Cancel</Link>}>
            <Field label="Photo"><UploadField kind="instructor" name="photoUrl" defaultValue={current?.photoUrl} accept="image/*" image /></Field>
            <Field label="Name" htmlFor="name"><Input id="name" name="name" defaultValue={current?.name} required /></Field>
            <Field label="Title" htmlFor="title" hint="e.g. Vedic scholar, Krishna Yajurveda"><Input id="title" name="title" defaultValue={current?.title ?? ""} /></Field>
            <Field label="Slug" htmlFor="slug"><Input id="slug" name="slug" defaultValue={current?.slug} /></Field>
            <Field label="Biography" htmlFor="bio"><Textarea id="bio" name="bio" defaultValue={current?.bio ?? ""} rows={6} /></Field>
            <Field label="Lineage / guru-parampara" htmlFor="lineage"><Textarea id="lineage" name="lineage" defaultValue={current?.lineage ?? ""} rows={2} /></Field>
            <Field label="Specialties" htmlFor="specialties" hint="Comma separated"><Input id="specialties" name="specialties" defaultValue={current?.specialties.join(", ")} /></Field>
            <Field label="Languages" htmlFor="languages" hint="Comma separated"><Input id="languages" name="languages" defaultValue={current?.languages.join(", ")} /></Field>
            <Field label="Linked login email (optional)" htmlFor="userEmail" hint="Gives this teacher an instructor account for the admin area."><Input id="userEmail" name="userEmail" type="email" defaultValue={current?.user?.email ?? ""} /></Field>
            <Field label="Sort order" htmlFor="sortOrder"><Input id="sortOrder" name="sortOrder" type="number" defaultValue={current?.sortOrder ?? 0} /></Field>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isActive" defaultChecked={current?.isActive ?? true} />Show on website</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isFeatured" defaultChecked={current?.isFeatured} />Feature on homepage</label>
          </AdminForm>
        </aside>
      ) : null}
    </div>
  );
}
