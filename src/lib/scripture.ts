import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizeForSearch } from "@/lib/search-text";

export const verseInclude = {
  words: { orderBy: { sortOrder: "asc" } },
  translations: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] },
} satisfies Prisma.SanskritTextInclude;

export type VerseRecord = Prisma.SanskritTextGetPayload<{ include: typeof verseInclude }>;

export type VerseData = {
  id: string;
  reference: string | null;
  devanagari: string;
  transliteration: string | null;
  pronunciationNotes: string | null;
  audioUrl: string | null;
  videoStartSec: number | null;
  videoEndSec: number | null;
  isPlaceholder: boolean;
  words: { word: string; transliteration: string | null; meaning: string; language: string; grammar: string | null }[];
  translations: { id: string; language: string; kind: string; content: string; author: string | null; source: string | null }[];
};

export function toVerseData(v: VerseRecord, audioUrl?: string | null): VerseData {
  return {
    id: v.id,
    reference: v.reference,
    devanagari: v.devanagari,
    transliteration: v.transliteration,
    pronunciationNotes: v.pronunciationNotes,
    audioUrl: audioUrl ?? v.audioUrl,
    videoStartSec: v.videoStartSec,
    videoEndSec: v.videoEndSec,
    isPlaceholder: v.isPlaceholder,
    words: v.words.map((w) => ({ word: w.word, transliteration: w.transliteration, meaning: w.meaning, language: w.language, grammar: w.grammar })),
    translations: v.translations.map((t) => ({ id: t.id, language: t.language, kind: t.kind, content: t.content, author: t.author, source: t.source })),
  };
}

/** All section ids in a subtree (sections are shallow, so a few queries are fine). */
export async function sectionSubtree(sectionId: string) {
  const ids = [sectionId];
  let frontier = [sectionId];
  for (let depth = 0; depth < 5 && frontier.length; depth++) {
    const children = await db.textSection.findMany({ where: { parentId: { in: frontier } }, select: { id: true } });
    frontier = children.map((c) => c.id);
    ids.push(...frontier);
  }
  return ids;
}

/** Texts for a lesson's reading mode: texts linked directly + texts of the lesson's section subtree. */
export async function lessonTexts(lesson: { id: string; textSectionId: string | null }) {
  const sectionIds = lesson.textSectionId ? await sectionSubtree(lesson.textSectionId) : [];
  return db.sanskritText.findMany({
    where: { OR: [{ lessonId: lesson.id }, ...(sectionIds.length ? [{ sectionId: { in: sectionIds } }] : [])] },
    include: verseInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    take: 300,
  });
}

export async function rebuildTextSearch(textId: string) {
  const t = await db.sanskritText.findUnique({ where: { id: textId }, include: { words: true, translations: true, collection: { select: { title: true } } } });
  if (!t) return;
  await db.sanskritText.update({
    where: { id: textId },
    data: {
      searchText: normalizeForSearch(
        t.devanagari,
        t.transliteration,
        t.reference,
        t.collection?.title,
        t.words.map((w) => `${w.word} ${w.transliteration ?? ""} ${w.meaning}`).join(" "),
        t.translations.filter((x) => x.kind === "TRANSLATION").map((x) => x.content).join(" "),
      ),
    },
  });
}
