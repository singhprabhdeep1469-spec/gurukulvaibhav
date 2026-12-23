import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { Badge, Table } from "@/components/ui/misc";
import { Field, Input } from "@/components/ui/input";
import { saveCollection } from "@/server/actions/admin/scripture";

export const metadata = { title: "Scripture texts" };

export default async function ScriptureAdmin() {
  await requirePermissionPage("content:manage");
  const collections = await db.textCollection.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }], include: { _count: { select: { texts: true, sections: true } } } });
  const placeholders = await db.sanskritText.groupBy({ by: ["collectionId"], where: { isPlaceholder: true }, _count: true });
  const ph = new Map(placeholders.map((p) => [p.collectionId, p._count]));
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div>
        <AdminHeader title="Scripture texts" description="Collections of verses (Gita, Rudram, stotrams, mantras) with transliteration, word meanings and translations. Lessons link to sections of these collections for reading mode." />
        <Table>
          <thead><tr><th>Collection</th><th>Sections</th><th>Verses</th><th>Unverified</th><th>Visible</th></tr></thead>
          <tbody>
            {collections.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/admin/scripture/${c.id}`} className="font-medium text-maroon-800 hover:underline">{c.title}</Link> {c.titleDevanagari ? <span className="sanskrit text-muted">{c.titleDevanagari}</span> : null}</td>
                <td>{c._count.sections}</td>
                <td>{c._count.texts}</td>
                <td>{ph.get(c.id) ? <Badge variant="gold">{ph.get(c.id)} placeholder</Badge> : "—"}</td>
                <td>{c.isPublished ? "yes" : "no"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
        <h2 className="mb-3 font-display text-xl text-maroon-800">New collection</h2>
        <AdminForm action={saveCollection.bind(null, null)} submitLabel="Create">
          <Field label="Title" htmlFor="title"><Input id="title" name="title" required placeholder="e.g. Vishnu Sahasranamam" /></Field>
          <Field label="Title in Devanagari" htmlFor="titleDevanagari"><Input id="titleDevanagari" name="titleDevanagari" className="sanskrit" /></Field>
          <Field label="Section levels" htmlFor="levelLabels" hint='Comma separated, e.g. "Chapter" or "Part, Anuvaka"'><Input id="levelLabels" name="levelLabels" defaultValue="Chapter" /></Field>
          <Field label="Unit label" htmlFor="unitLabel"><Input id="unitLabel" name="unitLabel" defaultValue="Verse" /></Field>
          <input type="hidden" name="isPublished" value="on" />
        </AdminForm>
      </aside>
    </div>
  );
}
