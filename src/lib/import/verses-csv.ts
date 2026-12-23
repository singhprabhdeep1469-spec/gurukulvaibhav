import Papa from "papaparse";

/**
 * Verse import format (pure, testable). Columns:
 *   section        — section path separated by " / ", e.g. "Chapter 2" or "Namakam / Anuvaka 1" (created if missing)
 *   reference      — e.g. "2.47"
 *   number         — verse number within the section (optional)
 *   devanagari     — required
 *   transliteration, pronunciation_notes (optional)
 *   translation_en, translation_hi, translation_<lang> (optional; any number of languages)
 *   words_en       — word-by-word glosses: "word|transliteration|meaning; word|transliteration|meaning"
 *   source         — attribution for the translations (optional)
 */
export type VerseRow = {
  line: number;
  sectionPath: string[];
  reference: string | null;
  number: number | null;
  devanagari: string;
  transliteration: string | null;
  pronunciationNotes: string | null;
  translations: { language: string; content: string }[];
  words: { word: string; transliteration: string | null; meaning: string }[];
  source: string | null;
};

export function parseGlosses(s: string) {
  return s
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [word, translit, ...rest] = p.split("|").map((x) => x.trim());
      const meaning = rest.join("|").trim();
      return { word: word ?? "", transliteration: translit || null, meaning };
    })
    .filter((g) => g.word && g.meaning);
}

export function parseVersesCsv(text: string): { rows: VerseRow[]; errors: { line: number; message: string }[] } {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_") });
  const errors = parsed.errors.map((e) => ({ line: (e.row ?? 0) + 2, message: e.message }));
  if (!parsed.meta.fields?.includes("devanagari")) return { rows: [], errors: [{ line: 1, message: "Missing required column: devanagari" }] };
  if (parsed.data.length > 3000) return { rows: [], errors: [{ line: 1, message: "Too many rows (max 3000 per file)." }] };
  const rows: VerseRow[] = [];
  parsed.data.forEach((r, i) => {
    const line = i + 2;
    const devanagari = (r.devanagari ?? "").trim();
    if (!devanagari) return void errors.push({ line, message: "devanagari is empty" });
    if (devanagari.length > 5000) return void errors.push({ line, message: "devanagari is too long" });
    const num = (r.number ?? "").trim();
    if (num && !/^\d+$/.test(num)) return void errors.push({ line, message: "number must be a whole number" });
    const translations = Object.entries(r)
      .filter(([k, v]) => /^translation_[a-z]{2,3}$/.test(k) && v?.trim())
      .map(([k, v]) => ({ language: k.slice("translation_".length), content: v.trim() }));
    rows.push({
      line,
      sectionPath: (r.section ?? "").split("/").map((s) => s.trim()).filter(Boolean),
      reference: r.reference?.trim() || null,
      number: num ? Number(num) : null,
      devanagari,
      transliteration: r.transliteration?.trim() || null,
      pronunciationNotes: r.pronunciation_notes?.trim() || null,
      translations,
      words: parseGlosses(r.words_en ?? ""),
      source: r.source?.trim() || null,
    });
  });
  return { rows, errors };
}
