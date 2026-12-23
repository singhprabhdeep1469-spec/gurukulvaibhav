"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { rebuildTextSearch } from "@/lib/scripture";
import { type ActionResult, UserFacingError, zCheckbox, zCsv, zInt, zOptional, zSlug } from "@/lib/actions";
import { parseVersesCsv } from "@/lib/import/verses-csv";
import { slugify } from "@/lib/utils";
import { adminAction, fdObject } from "./_helpers";

const SITE = ["/"];

const collectionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.union([zSlug, z.literal("")]).optional(),
  titleDevanagari: zOptional(160),
  description: zOptional(5000),
  levelLabels: zCsv,
  unitLabel: z.string().trim().min(1).max(40).default("Verse"),
  sourceNote: zOptional(2000),
  isPublished: zCheckbox,
  sortOrder: zInt(-1000, 1000).default(0),
});

export async function saveCollection(id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const d = collectionSchema.parse(fdObject(fd));
    const slug = d.slug || slugify(d.title);
    if (await db.textCollection.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) throw new UserFacingError(`Slug "${slug}" is already used.`);
    const c = id ? await db.textCollection.update({ where: { id }, data: { ...d, slug } }) : await db.textCollection.create({ data: { ...d, slug } });
    await ctx.audit(id ? "collection.update" : "collection.create", "TextCollection", c.id);
    return { ok: true, message: "Collection saved.", data: id ? undefined : { redirect: `/admin/scripture/${c.id}` } };
  }, SITE);
}

export async function deleteCollection(id: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const linked = await db.lesson.count({ where: { textSection: { collectionId: id } } });
    if (linked) throw new UserFacingError(`${linked} lesson(s) show sections of this collection. Unlink them first.`);
    await db.textCollection.delete({ where: { id } });
    await ctx.audit("collection.delete", "TextCollection", id);
    return { ok: true, message: "Collection deleted.", data: { redirect: "/admin/scripture" } };
  }, SITE);
}

const sectionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  titleDevanagari: zOptional(200),
  number: z.union([z.coerce.number().int().min(0).max(100000), z.literal("").transform(() => null)]).optional().nullable(),
  parentId: zOptional(40),
  summary: zOptional(5000),
  sortOrder: zInt(-100000, 100000).default(0),
});

export async function saveSection(collectionId: string, id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = sectionSchema.parse(fdObject(fd));
    if (d.parentId) {
      const parent = await db.textSection.findFirst({ where: { id: d.parentId, collectionId } });
      if (!parent) throw new UserFacingError("Parent section not found in this collection.");
      // Prevent cycles: walk up from the parent.
      for (let p: string | null = parent.id; p; p = (await db.textSection.findUnique({ where: { id: p }, select: { parentId: true } }))?.parentId ?? null) {
        if (p === id) throw new UserFacingError("A section cannot be placed inside itself.");
      }
    }
    const s = id ? await db.textSection.update({ where: { id, collectionId }, data: d }) : await db.textSection.create({ data: { ...d, collectionId } });
    await ctx.audit("section.save", "TextSection", s.id);
    return { ok: true, message: "Section saved." };
  }, SITE);
}

export async function deleteSection(id: string) {
  return adminAction("content:manage", async (ctx) => {
    const s = await db.textSection.findUnique({ where: { id }, include: { _count: { select: { children: true, texts: true, lessons: true } } } });
    if (!s) throw new UserFacingError("Section not found.");
    if (s._count.children || s._count.texts) throw new UserFacingError("Remove its sub-sections and verses first.");
    await db.textSection.delete({ where: { id } });
    await ctx.audit("section.delete", "TextSection", id);
    return { ok: true, message: "Section deleted." };
  }, SITE);
}

const textSchema = z.object({
  sectionId: zOptional(40),
  reference: zOptional(60),
  number: z.union([z.coerce.number().int().min(0).max(100000), z.literal("").transform(() => null)]).optional().nullable(),
  sortOrder: zInt(-100000, 100000).default(0),
  devanagari: z.string().trim().min(1, "Devanagari text is required").max(5000),
  transliteration: zOptional(5000),
  pronunciationNotes: zOptional(5000),
  audioStorageKey: zOptional(500),
  videoStartSec: z.union([z.coerce.number().int().min(0), z.literal("").transform(() => null)]).optional().nullable(),
  videoEndSec: z.union([z.coerce.number().int().min(0), z.literal("").transform(() => null)]).optional().nullable(),
  isPlaceholder: zCheckbox,
  glossLanguage: z.string().trim().regex(/^[a-z]{2,3}$/).default("en"),
  glosses: z.string().max(20000).optional().default(""),
});

export async function saveText(collectionId: string, id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const { glossLanguage, glosses, ...d } = textSchema.parse(fdObject(fd));
    if (d.sectionId && !(await db.textSection.findFirst({ where: { id: d.sectionId, collectionId } }))) throw new UserFacingError("Choose a section from this collection.");
    if (d.audioStorageKey && !d.audioStorageKey.startsWith("audio/")) throw new UserFacingError("Invalid audio file reference.");
    if (d.videoStartSec != null && d.videoEndSec != null && d.videoEndSec < d.videoStartSec) throw new UserFacingError("Video end time must be after the start time.");
    // Glosses are edited as lines: word | transliteration | meaning | grammar
    const words = glosses
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, i) => {
        const [word, transliteration, meaning, grammar] = l.split("|").map((x) => x?.trim());
        if (!word || !meaning) throw new UserFacingError(`Word list line ${i + 1}: use "word | transliteration | meaning".`);
        return { word, transliteration: transliteration || null, meaning, grammar: grammar || null, language: glossLanguage, sortOrder: i };
      });
    const text = await db.$transaction(async (tx) => {
      const t = id ? await tx.sanskritText.update({ where: { id }, data: { ...d, collectionId } }) : await tx.sanskritText.create({ data: { ...d, collectionId } });
      await tx.wordGloss.deleteMany({ where: { textId: t.id, language: glossLanguage } });
      if (words.length) await tx.wordGloss.createMany({ data: words.map((w) => ({ ...w, textId: t.id })) });
      return t;
    });
    await rebuildTextSearch(text.id);
    await ctx.audit(id ? "text.update" : "text.create", "SanskritText", text.id, { reference: d.reference, isPlaceholder: d.isPlaceholder });
    return { ok: true, message: "Verse saved.", data: id ? undefined : { redirect: `/admin/scripture/${collectionId}/texts/${text.id}` } };
  }, SITE);
}

export async function deleteText(id: string) {
  return adminAction<{ redirect?: string }>("content:manage", async (ctx) => {
    const t = await db.sanskritText.delete({ where: { id } });
    await ctx.audit("text.delete", "SanskritText", id);
    return { ok: true, message: "Verse deleted.", data: { redirect: `/admin/scripture/${t.collectionId}${t.sectionId ? `?section=${t.sectionId}` : ""}` } };
  }, SITE);
}

const translationSchema = z.object({
  language: z.string().trim().regex(/^[a-z]{2,3}$/, "Use a language code like en, hi, ta"),
  kind: z.enum(["TRANSLATION", "LINE_EXPLANATION", "COMMENTARY", "PRACTICAL"]),
  content: z.string().trim().min(1).max(50000),
  author: zOptional(200),
  source: zOptional(500),
});

export async function saveTranslation(textId: string, id: string | null, _: ActionResult<unknown>, fd: FormData) {
  return adminAction("content:manage", async (ctx) => {
    const d = translationSchema.parse(fdObject(fd));
    const tr = id ? await db.translation.update({ where: { id, textId }, data: d }) : await db.translation.create({ data: { ...d, textId, sortOrder: await db.translation.count({ where: { textId } }) } });
    await rebuildTextSearch(textId);
    await ctx.audit("translation.save", "SanskritText", textId, { translationId: tr.id, language: d.language, kind: d.kind });
    return { ok: true, message: "Saved." };
  }, SITE);
}

export async function deleteTranslation(id: string) {
  return adminAction("content:manage", async (ctx) => {
    const tr = await db.translation.delete({ where: { id } });
    await rebuildTextSearch(tr.textId);
    await ctx.audit("translation.delete", "SanskritText", tr.textId, { translationId: id });
    return { ok: true, message: "Removed." };
  }, SITE);
}

/** Bulk-import verses into a collection (sections created from paths). Validate first; commit is all-or-nothing. */
export async function importVerses(collectionId: string, _: ActionResult<{ errors: { line: number; message: string }[]; count: number; committed: boolean }>, fd: FormData) {
  return adminAction<{ errors: { line: number; message: string }[]; count: number; committed: boolean }>("content:manage", async (ctx) => {
    const commit = fd.get("mode") === "commit";
    const markPlaceholder = fd.get("isPlaceholder") === "on";
    const { rows, errors } = parseVersesCsv(String(fd.get("csv") ?? ""));
    if (!commit || errors.length) return { ok: true, message: errors.length ? `${errors.length} problem(s) — nothing imported.` : `${rows.length} verses ready to import.`, data: { errors, count: rows.length, committed: false } };
    const ids: string[] = [];
    await db.$transaction(
      async (tx) => {
        const sectionCache = new Map<string, string>();
        const ensurePath = async (path: string[]) => {
          let parentId: string | null = null;
          for (let i = 0; i < path.length; i++) {
            const key = path.slice(0, i + 1).join("/");
            let sid = sectionCache.get(key);
            if (!sid) {
              const found: { id: string } | null = await tx.textSection.findFirst({ where: { collectionId, parentId, title: path[i]! }, select: { id: true } });
              const count: number = await tx.textSection.count({ where: { collectionId, parentId } });
              sid = found?.id ?? (await tx.textSection.create({ data: { collectionId, parentId, title: path[i]!, sortOrder: count + 1, number: /\d+$/.test(path[i]!) ? Number(path[i]!.match(/\d+$/)![0]) : null } })).id;
              sectionCache.set(key, sid);
            }
            parentId = sid;
          }
          return parentId;
        };
        let order = await tx.sanskritText.count({ where: { collectionId } });
        for (const r of rows) {
          const sectionId = r.sectionPath.length ? await ensurePath(r.sectionPath) : null;
          const existing = r.reference ? await tx.sanskritText.findFirst({ where: { collectionId, reference: r.reference }, select: { id: true } }) : null;
          const data = { collectionId, sectionId, reference: r.reference, number: r.number, devanagari: r.devanagari, transliteration: r.transliteration, pronunciationNotes: r.pronunciationNotes, isPlaceholder: markPlaceholder };
          const t = existing ? await tx.sanskritText.update({ where: { id: existing.id }, data }) : await tx.sanskritText.create({ data: { ...data, sortOrder: ++order } });
          if (r.words.length) {
            await tx.wordGloss.deleteMany({ where: { textId: t.id, language: "en" } });
            await tx.wordGloss.createMany({ data: r.words.map((w, i) => ({ ...w, textId: t.id, language: "en", sortOrder: i })) });
          }
          for (const tr of r.translations) {
            await tx.translation.deleteMany({ where: { textId: t.id, language: tr.language, kind: "TRANSLATION" } });
            await tx.translation.create({ data: { textId: t.id, language: tr.language, kind: "TRANSLATION", content: tr.content, source: r.source } });
          }
          ids.push(t.id);
        }
      },
      { timeout: 180_000, maxWait: 10_000 },
    );
    for (const id of ids) await rebuildTextSearch(id);
    await ctx.audit("import.verses_csv", "TextCollection", collectionId, { rows: rows.length });
    return { ok: true, message: `Imported ${rows.length} verses.`, data: { errors: [], count: rows.length, committed: true } };
  }, SITE);
}
