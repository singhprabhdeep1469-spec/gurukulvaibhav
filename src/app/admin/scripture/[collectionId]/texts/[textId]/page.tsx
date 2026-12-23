import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { UploadField } from "@/components/admin/upload-field";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { deleteText, deleteTranslation, saveText, saveTranslation } from "@/server/actions/admin/scripture";

export const metadata = { title: "Verse" };

const KIND_LABEL = { TRANSLATION: "Translation", LINE_EXPLANATION: "Line-by-line explanation", COMMENTARY: "Commentary / interpretation", PRACTICAL: "Practical application" } as const;

function KindSelect({ id, value }: { id: string; value?: string }) {
  return <Select id={id} name="kind" defaultValue={value ?? "TRANSLATION"}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>;
}

export default async function TextEditor({ params, searchParams }: { params: Promise<{ collectionId: string; textId: string }>; searchParams: Promise<{ section?: string; gloss?: string }> }) {
  await requirePermissionPage("content:manage");
  const [{ collectionId, textId }, sp] = await Promise.all([params, searchParams]);
  const collection = await db.textCollection.findUnique({ where: { id: collectionId }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  if (!collection) notFound();
  const isNew = textId === "new";
  const text = isNew ? null : await db.sanskritText.findFirst({ where: { id: textId, collectionId }, include: { words: { orderBy: { sortOrder: "asc" } }, translations: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } } });
  if (!isNew && !text) notFound();
  const glossLang = sp.gloss ?? "en";
  const glossLines = text?.words.filter((w) => w.language === glossLang).map((w) => [w.word, w.transliteration ?? "", w.meaning, w.grammar ?? ""].join(" | ").replace(/( \| )+$/, "")).join("\n") ?? "";

  const sections: { id: string; label: string }[] = [];
  const walk = (parentId: string | null, depth: number) => collection.sections.filter((s) => s.parentId === parentId).forEach((s) => { sections.push({ id: s.id, label: `${"— ".repeat(depth)}${s.title}` }); walk(s.id, depth + 1); });
  walk(null, 0);
  const sectionId = text?.sectionId ?? sp.section ?? "";

  return (
    <div className="max-w-5xl space-y-6">
      <AdminHeader
        title={isNew ? `New ${collection.unitLabel.toLowerCase()}` : `${collection.unitLabel} ${text!.reference ?? ""}`}
        back={{ href: `/admin/scripture/${collectionId}${sectionId ? `?section=${sectionId}` : ""}`, label: collection.title }}
        actions={text ? <ActionButton size="sm" variant="destructive" confirm="Delete this verse with its translations?" action={deleteText.bind(null, text.id)}><Trash2 />Delete</ActionButton> : null}
      />
      <section className="rounded-2xl border border-sand bg-parchment p-5">
        <AdminForm action={saveText.bind(null, collectionId, text?.id ?? null)} submitLabel={isNew ? "Create" : "Save verse"} className="grid gap-4 md:grid-cols-3">
          <Field label="Section" htmlFor="sectionId"><Select id="sectionId" name="sectionId" defaultValue={sectionId}><option value="">— None —</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
          <Field label="Reference" htmlFor="reference" hint="e.g. 2.47"><Input id="reference" name="reference" defaultValue={text?.reference ?? ""} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Number" htmlFor="number"><Input id="number" name="number" type="number" min={0} defaultValue={text?.number ?? ""} /></Field>
            <Field label="Order" htmlFor="sortOrder"><Input id="sortOrder" name="sortOrder" type="number" defaultValue={text?.sortOrder ?? 0} /></Field>
          </div>
          <Field label="Devanagari" htmlFor="devanagari" className="md:col-span-3"><Textarea id="devanagari" name="devanagari" defaultValue={text?.devanagari} rows={4} required className="sanskrit text-xl leading-relaxed" /></Field>
          <Field label="Transliteration (IAST)" htmlFor="transliteration" className="md:col-span-3"><Textarea id="transliteration" name="transliteration" defaultValue={text?.transliteration ?? ""} rows={3} className="italic" /></Field>
          <Field label="Pronunciation / svara notes" htmlFor="pronunciationNotes" className="md:col-span-3"><Textarea id="pronunciationNotes" name="pronunciationNotes" defaultValue={text?.pronunciationNotes ?? ""} rows={2} /></Field>
          <Field label="Recitation audio (MP3/M4A)" className="md:col-span-2"><UploadField kind="audio" name="audioStorageKey" defaultValue={text?.audioStorageKey} accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Video start (s)" htmlFor="videoStartSec"><Input id="videoStartSec" name="videoStartSec" type="number" min={0} defaultValue={text?.videoStartSec ?? ""} /></Field>
            <Field label="Video end (s)" htmlFor="videoEndSec"><Input id="videoEndSec" name="videoEndSec" type="number" min={0} defaultValue={text?.videoEndSec ?? ""} /></Field>
          </div>
          <div className="md:col-span-3">
            <div className="mb-1 flex items-center gap-3">
              <span className="text-sm font-medium">Word-by-word meanings</span>
              <input type="hidden" name="glossLanguage" value={glossLang} />
              {["en", "hi"].map((l) => <a key={l} href={`?gloss=${l}${sp.section ? `&section=${sp.section}` : ""}`} className={`rounded-full px-2.5 py-0.5 text-xs ${l === glossLang ? "bg-maroon-700 text-ivory" : "border border-sand"}`}>{l.toUpperCase()}</a>)}
            </div>
            <Textarea name="glosses" defaultValue={glossLines} rows={6} className="font-mono text-sm" aria-label="Word meanings" placeholder={"धर्मक्षेत्रे | dharma-kṣetre | in the field of dharma | locative\nकुरुक्षेत्रे | kuru-kṣetre | at Kurukshetra"} />
            <p className="mt-1 text-xs text-muted">One word per line: <code>word | transliteration | meaning | grammar (optional)</code></p>
          </div>
          <label className="flex items-center gap-2 text-sm md:col-span-3"><Checkbox name="isPlaceholder" defaultChecked={text?.isPlaceholder ?? true} />Unverified / placeholder — uncheck only after a qualified teacher has reviewed the text and translations</label>
        </AdminForm>
      </section>

      {text ? (
        <section className="space-y-4 rounded-2xl border border-sand bg-parchment p-5">
          <h2 className="font-display text-2xl text-maroon-800">Translations & explanations</h2>
          {text.translations.map((t) => (
            <details key={t.id} className="rounded-xl border border-sand bg-white/60 p-4">
              <summary className="flex cursor-pointer items-center gap-2 text-sm"><Badge variant="outline">{t.language}</Badge><b>{KIND_LABEL[t.kind]}</b><span className="truncate text-muted">{t.content.slice(0, 90)}</span></summary>
              <AdminForm action={saveTranslation.bind(null, text.id, t.id)} className="mt-3 grid gap-3 md:grid-cols-4" footer={<ActionButton size="sm" variant="ghost" confirm="Remove?" action={deleteTranslation.bind(null, t.id)}><Trash2 />Remove</ActionButton>}>
                <Field label="Language" htmlFor={`l-${t.id}`}><Input id={`l-${t.id}`} name="language" defaultValue={t.language} /></Field>
                <Field label="Kind" htmlFor={`k-${t.id}`}><KindSelect id={`k-${t.id}`} value={t.kind} /></Field>
                <Field label="Author" htmlFor={`a-${t.id}`}><Input id={`a-${t.id}`} name="author" defaultValue={t.author ?? ""} /></Field>
                <Field label="Source" htmlFor={`s-${t.id}`}><Input id={`s-${t.id}`} name="source" defaultValue={t.source ?? ""} /></Field>
                <Field label="Text" htmlFor={`c-${t.id}`} className="md:col-span-4"><Textarea id={`c-${t.id}`} name="content" defaultValue={t.content} rows={5} /></Field>
              </AdminForm>
            </details>
          ))}
          <div className="rounded-xl border border-dashed border-gold-400 p-4">
            <h3 className="mb-2 font-medium">Add translation or explanation</h3>
            <AdminForm action={saveTranslation.bind(null, text.id, null)} submitLabel="Add" resetOnSuccess className="grid gap-3 md:grid-cols-4">
              <Field label="Language" htmlFor="nl"><Input id="nl" name="language" defaultValue="en" /></Field>
              <Field label="Kind" htmlFor="nk"><KindSelect id="nk" /></Field>
              <Field label="Author / translator" htmlFor="na"><Input id="na" name="author" /></Field>
              <Field label="Source / edition" htmlFor="ns"><Input id="ns" name="source" /></Field>
              <Field label="Text" htmlFor="nc" className="md:col-span-4"><Textarea id="nc" name="content" rows={4} required /></Field>
            </AdminForm>
          </div>
        </section>
      ) : null}
    </div>
  );
}
