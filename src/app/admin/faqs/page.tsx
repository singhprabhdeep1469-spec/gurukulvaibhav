import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/input";
import { deleteFaq, saveFaq } from "@/server/actions/admin/site";

export const metadata = { title: "FAQs" };

export default async function FaqsAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermissionPage("site:manage");
  const { edit } = await searchParams;
  const faqs = await db.faq.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  const f = edit && edit !== "new" ? faqs.find((x) => x.id === edit) : null;
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_440px]">
      <div>
        <AdminHeader title="FAQs" description="Shown on the FAQ page and homepage." actions={<Button asChild><Link href="?edit=new"><Plus />New</Link></Button>} />
        <ul className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
          {faqs.map((x) => (
            <li key={x.id} className="flex items-start gap-3 px-4 py-3">
              <Badge variant="outline">{x.group}</Badge>
              <Link href={`?edit=${x.id}`} className="flex-1 text-sm hover:underline">{x.question}</Link>
              {!x.isPublished ? <Badge variant="muted">hidden</Badge> : null}
              <ActionButton size="sm" variant="ghost" aria-label="Delete" confirm="Delete FAQ?" action={deleteFaq.bind(null, x.id)}><Trash2 /></ActionButton>
            </li>
          ))}
        </ul>
      </div>
      {edit ? (
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
          <AdminForm key={edit} action={saveFaq.bind(null, f?.id ?? null)} footer={<Link href="/admin/faqs" className="text-sm text-muted">Cancel</Link>}>
            <Field label="Question" htmlFor="q"><Input id="q" name="question" defaultValue={f?.question} required /></Field>
            <Field label="Answer" htmlFor="a"><Textarea id="a" name="answer" defaultValue={f?.answer} rows={6} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Group" htmlFor="g"><Input id="g" name="group" defaultValue={f?.group ?? "General"} /></Field>
              <Field label="Order" htmlFor="o"><Input id="o" name="sortOrder" type="number" defaultValue={f?.sortOrder ?? 0} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={f?.isPublished ?? true} />Published</label>
          </AdminForm>
        </aside>
      ) : null}
    </div>
  );
}
