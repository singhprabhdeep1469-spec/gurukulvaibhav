import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { VerseImport } from "@/components/admin/verse-import";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { deleteCollection, deleteSection, saveCollection, saveSection } from "@/server/actions/admin/scripture";
import { cn } from "@/lib/utils";

export const metadata = { title: "Collection" };

export default async function CollectionAdmin({ params, searchParams }: { params: Promise<{ collectionId: string }>; searchParams: Promise<{ section?: string; tab?: string }> }) {
  await requirePermissionPage("content:manage");
  const [{ collectionId }, sp] = await Promise.all([params, searchParams]);
  const c = await db.textCollection.findUnique({ where: { id: collectionId }, include: { sections: { orderBy: [{ sortOrder: "asc" }, { number: "asc" }], include: { _count: { select: { texts: true } } } } } });
  if (!c) notFound();
  const current = sp.section ? c.sections.find((s) => s.id === sp.section) : null;
  const texts = await db.sanskritText.findMany({ where: { collectionId, sectionId: current ? current.id : null }, orderBy: [{ sortOrder: "asc" }, { number: "asc" }], select: { id: true, reference: true, devanagari: true, isPlaceholder: true, _count: { select: { translations: true, words: true } } }, take: 500 });

  const tree: { id: string; title: string; depth: number; count: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const s of c.sections.filter((x) => x.parentId === parentId)) {
      tree.push({ id: s.id, title: s.title, depth, count: s._count.texts });
      walk(s.id, depth + 1);
    }
  };
  walk(null, 0);
  const tab = sp.tab ?? "verses";

  return (
    <div className="space-y-6">
      <AdminHeader title={c.title} back={{ href: "/admin/scripture", label: "Scripture texts" }} description={`${c.sections.length} sections · levels: ${c.levelLabels.join(" › ") || "—"} · unit: ${c.unitLabel}`} actions={<><Button asChild size="sm" variant="outline"><Link href={`/library/${c.slug}`} target="_blank">View in library</Link></Button><ActionButton size="sm" variant="destructive" confirm="Delete the whole collection with all verses?" action={deleteCollection.bind(null, c.id)}><Trash2 />Delete</ActionButton></>} />
      <nav className="flex gap-1 border-b border-sand">
        {[["verses", "Sections & verses"], ["import", "Import verses (CSV)"], ["settings", "Settings"]].map(([id, label]) => <Link key={id} href={`?tab=${id}${current ? `&section=${current.id}` : ""}`} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === id ? "border-saffron-600 font-medium text-maroon-800" : "border-transparent text-muted")}>{label}</Link>)}
      </nav>

      {tab === "settings" ? (
        <div className="max-w-2xl rounded-2xl border border-sand bg-parchment p-5">
          <AdminForm action={saveCollection.bind(null, c.id)}>
            <Field label="Title" htmlFor="title"><Input id="title" name="title" defaultValue={c.title} required /></Field>
            <Field label="Slug" htmlFor="slug"><Input id="slug" name="slug" defaultValue={c.slug} /></Field>
            <Field label="Title in Devanagari" htmlFor="titleDevanagari"><Input id="titleDevanagari" name="titleDevanagari" defaultValue={c.titleDevanagari ?? ""} className="sanskrit" /></Field>
            <Field label="Description" htmlFor="description"><Textarea id="description" name="description" defaultValue={c.description ?? ""} rows={4} /></Field>
            <Field label="Section levels" htmlFor="levelLabels"><Input id="levelLabels" name="levelLabels" defaultValue={c.levelLabels.join(", ")} /></Field>
            <Field label="Unit label" htmlFor="unitLabel"><Input id="unitLabel" name="unitLabel" defaultValue={c.unitLabel} /></Field>
            <Field label="Source / edition note" htmlFor="sourceNote" hint="Shown to students — cite the edition the text and translations come from."><Textarea id="sourceNote" name="sourceNote" defaultValue={c.sourceNote ?? ""} rows={2} /></Field>
            <Field label="Sort order" htmlFor="sortOrder"><Input id="sortOrder" name="sortOrder" type="number" defaultValue={c.sortOrder} /></Field>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={c.isPublished} />Visible in the Scripture Library</label>
          </AdminForm>
        </div>
      ) : null}

      {tab === "import" ? <div className="max-w-4xl rounded-2xl border border-sand bg-parchment p-5"><VerseImport collectionId={c.id} /></div> : null}

      {tab === "verses" ? (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="space-y-4">
            <ul className="rounded-2xl border border-sand bg-parchment p-2 text-sm">
              <li><Link href="?tab=verses" className={cn("block rounded-lg px-3 py-1.5", !current ? "bg-maroon-700 text-ivory" : "hover:bg-cream")}>(No section)</Link></li>
              {tree.map((s) => <li key={s.id}><Link href={`?tab=verses&section=${s.id}`} style={{ paddingLeft: 12 + s.depth * 16 }} className={cn("flex justify-between rounded-lg py-1.5 pr-3", current?.id === s.id ? "bg-maroon-700 text-ivory" : "hover:bg-cream")}><span className="truncate">{s.title}</span><span className="text-xs opacity-70">{s.count}</span></Link></li>)}
            </ul>
            <details className="rounded-2xl border border-sand bg-parchment p-4">
              <summary className="cursor-pointer text-sm font-medium">Add section</summary>
              <AdminForm action={saveSection.bind(null, c.id, null)} submitLabel="Add" resetOnSuccess className="mt-3">
                <Field label="Title" htmlFor="ns-title"><Input id="ns-title" name="title" required placeholder="e.g. Chapter 3" /></Field>
                <Field label="Number" htmlFor="ns-num"><Input id="ns-num" name="number" type="number" min={0} /></Field>
                <Field label="Inside" htmlFor="ns-parent"><Select id="ns-parent" name="parentId" defaultValue={current?.id ?? ""}><option value="">— Top level —</option>{tree.map((s) => <option key={s.id} value={s.id}>{"— ".repeat(s.depth)}{s.title}</option>)}</Select></Field>
                <Field label="Sort order" htmlFor="ns-sort"><Input id="ns-sort" name="sortOrder" type="number" defaultValue={tree.length + 1} /></Field>
              </AdminForm>
            </details>
          </aside>
          <div className="space-y-4">
            {current ? (
              <details className="rounded-2xl border border-sand bg-parchment p-4">
                <summary className="cursor-pointer text-sm font-medium">Edit section “{current.title}”</summary>
                <AdminForm key={current.id} action={saveSection.bind(null, c.id, current.id)} className="mt-3 grid gap-3 md:grid-cols-2" footer={<ActionButton size="sm" variant="ghost" confirm="Delete this empty section?" action={deleteSection.bind(null, current.id)}><Trash2 />Delete section</ActionButton>}>
                  <Field label="Title" htmlFor="es-title"><Input id="es-title" name="title" defaultValue={current.title} required /></Field>
                  <Field label="Title in Devanagari" htmlFor="es-dev"><Input id="es-dev" name="titleDevanagari" defaultValue={current.titleDevanagari ?? ""} className="sanskrit" /></Field>
                  <Field label="Number" htmlFor="es-num"><Input id="es-num" name="number" type="number" defaultValue={current.number ?? ""} /></Field>
                  <Field label="Sort order" htmlFor="es-sort"><Input id="es-sort" name="sortOrder" type="number" defaultValue={current.sortOrder} /></Field>
                  <Field label="Inside" htmlFor="es-parent"><Select id="es-parent" name="parentId" defaultValue={current.parentId ?? ""}><option value="">— Top level —</option>{tree.filter((s) => s.id !== current.id).map((s) => <option key={s.id} value={s.id}>{"— ".repeat(s.depth)}{s.title}</option>)}</Select></Field>
                  <Field label="Summary" htmlFor="es-sum" className="md:col-span-2"><Textarea id="es-sum" name="summary" defaultValue={current.summary ?? ""} rows={2} /></Field>
                </AdminForm>
              </details>
            ) : null}
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-maroon-800">{current?.title ?? "Verses without a section"}</h2>
              <Button asChild size="sm"><Link href={`/admin/scripture/${c.id}/texts/new${current ? `?section=${current.id}` : ""}`}><Plus />Add {c.unitLabel.toLowerCase()}</Link></Button>
            </div>
            {texts.length === 0 ? <p className="text-sm text-muted">No verses here yet.</p> : (
              <ol className="divide-y divide-sand rounded-2xl border border-sand bg-parchment">
                {texts.map((t) => (
                  <li key={t.id}>
                    <Link href={`/admin/scripture/${c.id}/texts/${t.id}`} className="flex items-start gap-4 px-4 py-3 hover:bg-cream">
                      <span className="w-16 shrink-0 font-mono text-xs text-muted">{t.reference ?? "—"}</span>
                      <span className="sanskrit line-clamp-2 flex-1 text-lg leading-relaxed">{t.devanagari}</span>
                      <span className="shrink-0 text-xs text-muted">{t._count.translations} tr · {t._count.words} words</span>
                      {t.isPlaceholder ? <Badge variant="gold">unverified</Badge> : <Badge variant="success">verified</Badge>}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
