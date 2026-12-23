"use client";
import { useEffect, useMemo, useState } from "react";
import { AArrowDown, AArrowUp, Heart, Info, Pause, Play, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import type { VerseData } from "@/lib/scripture";
import { cn, formatTimestamp } from "@/lib/utils";
import { toggleFavoriteText } from "@/server/actions/student";

const LANG_LABEL: Record<string, string> = { en: "English", hi: "हिन्दी", sa: "संस्कृतम्", ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ", ml: "മലയാളം", mr: "मराठी", gu: "ગુજરાતી", bn: "বাংলা" };
const KIND_LABEL: Record<string, string> = { TRANSLATION: "Translation", LINE_EXPLANATION: "Line-by-line explanation", COMMENTARY: "Commentary", PRACTICAL: "Practical interpretation" };

type Toggles = { devanagari: boolean; transliteration: boolean; words: boolean; translation: boolean; commentary: boolean; notes: boolean };
const DEFAULT_TOGGLES: Toggles = { devanagari: true, transliteration: true, words: true, translation: true, commentary: false, notes: true };

/**
 * Reading mode for Sanskrit texts. Works standalone (scripture library) or next to the video,
 * where `currentTime` highlights the verse being chanted and `onSeek` jumps the video.
 */
export function ReadingPanel({
  verses,
  currentTime,
  onSeek,
  favorites = [],
  signedIn = false,
  compact = false,
}: {
  verses: VerseData[];
  currentTime?: number;
  onSeek?: (sec: number) => void;
  favorites?: string[];
  signedIn?: boolean;
  compact?: boolean;
}) {
  const [t, setT] = useState<Toggles>(DEFAULT_TOGGLES);
  const [size, setSize] = useState(compact ? 1.35 : 1.6);
  const languages = useMemo(() => [...new Set(verses.flatMap((v) => v.translations.map((x) => x.language)))], [verses]);
  const [lang, setLang] = useState<string>("en");
  const [favs, setFavs] = useState(new Set(favorites));
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("gk-reading-prefs");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.t) setT({ ...DEFAULT_TOGGLES, ...p.t });
        if (p.size) setSize(p.size);
        if (p.lang) setLang(p.lang);
      }
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem("gk-reading-prefs", JSON.stringify({ t, size, lang }));
  }, [t, size, lang]);

  const active = currentTime === undefined ? null : verses.find((v) => v.videoStartSec != null && currentTime >= v.videoStartSec && (v.videoEndSec == null || currentTime < v.videoEndSec))?.id;

  useEffect(() => {
    if (!active) return;
    document.getElementById(`verse-${active}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active]);

  if (verses.length === 0) return null;
  const anyPlaceholder = verses.some((v) => v.isPlaceholder);

  const chip = (key: keyof Toggles, label: string) => (
    <button type="button" aria-pressed={t[key]} onClick={() => setT((s) => ({ ...s, [key]: !s[key] }))} className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer", t[key] ? "border-maroon-700 bg-maroon-700 text-ivory" : "border-sand bg-parchment text-muted hover:text-charcoal")}>
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-1.5 bg-ivory/95 px-1 py-2 backdrop-blur">
        {chip("devanagari", "देवनागरी")}
        {chip("transliteration", "Transliteration")}
        {chip("words", "Word meanings")}
        {chip("translation", "Translation")}
        {chip("commentary", "Commentary")}
        {chip("notes", "Pronunciation")}
        {languages.length > 1 ? (
          <select aria-label="Translation language" value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-full border border-sand bg-parchment px-2 py-1 text-xs">
            {languages.map((l) => <option key={l} value={l}>{LANG_LABEL[l] ?? l}</option>)}
          </select>
        ) : null}
        <span className="ml-auto flex gap-1">
          <button type="button" aria-label="Smaller text" onClick={() => setSize((s) => Math.max(1, s - 0.15))} className="rounded-full p-1.5 text-muted hover:bg-cream cursor-pointer"><AArrowDown className="size-4" /></button>
          <button type="button" aria-label="Larger text" onClick={() => setSize((s) => Math.min(3, s + 0.15))} className="rounded-full p-1.5 text-muted hover:bg-cream cursor-pointer"><AArrowUp className="size-4" /></button>
        </span>
      </div>

      {anyPlaceholder ? (
        <p className="flex gap-2 rounded-xl border border-gold-400/50 bg-gold-300/20 px-3 py-2 text-xs text-gold-600">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Demo content: these texts are samples. Translations marked “[Placeholder]” must be replaced with verified content in Admin → Scripture.
        </p>
      ) : null}

      {verses.map((v) => {
        const translations = v.translations.filter((x) => x.language === lang || (!languages.includes(lang) && x.language === "en"));
        const main = translations.filter((x) => x.kind === "TRANSLATION");
        const extra = translations.filter((x) => x.kind !== "TRANSLATION");
        const words = v.words.filter((w) => w.language === lang || w.language === "en");
        return (
          <article id={`verse-${v.id}`} key={v.id} className={cn("scroll-mt-16 rounded-2xl border bg-parchment p-5 transition-colors", active === v.id ? "border-saffron-400 ring-2 ring-saffron-200" : "border-sand")}>
            <header className="mb-3 flex items-center gap-2">
              {v.reference ? <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-maroon-700">{v.reference}</span> : null}
              {onSeek && v.videoStartSec != null ? (
                <button type="button" onClick={() => onSeek(v.videoStartSec!)} className="inline-flex items-center gap-1 text-xs text-saffron-700 hover:underline cursor-pointer">
                  <PlayCircle className="size-3.5" />{formatTimestamp(v.videoStartSec)}
                </button>
              ) : null}
              <span className="ml-auto flex items-center gap-1">
                {v.audioUrl ? (
                  <button type="button" aria-label="Play recitation" onClick={() => {
                    const el = document.getElementById(`audio-${v.id}`) as HTMLAudioElement | null;
                    if (!el) return;
                    if (playing === v.id) { el.pause(); setPlaying(null); } else { document.querySelectorAll("audio[data-verse]").forEach((a) => (a as HTMLAudioElement).pause()); el.play(); setPlaying(v.id); }
                  }} className="rounded-full p-1.5 text-saffron-700 hover:bg-cream cursor-pointer">
                    {playing === v.id ? <Pause className="size-4" /> : <Play className="size-4" />}
                  </button>
                ) : null}
                {signedIn ? (
                  <button type="button" aria-label={favs.has(v.id) ? "Remove from favourites" : "Add to favourites"} onClick={async () => {
                    const res = await toggleFavoriteText(v.id);
                    if (res.ok && res.data) { setFavs((s) => { const n = new Set(s); if (res.data!.favorite) n.add(v.id); else n.delete(v.id); return n; }); toast.success(res.data.favorite ? "Saved to favourites" : "Removed from favourites"); }
                  }} className="rounded-full p-1.5 text-muted hover:bg-cream cursor-pointer">
                    <Heart className={cn("size-4", favs.has(v.id) && "fill-saffron-600 text-saffron-600")} />
                  </button>
                ) : null}
              </span>
              {v.audioUrl ? <audio id={`audio-${v.id}`} data-verse src={v.audioUrl} preload="none" onEnded={() => setPlaying(null)} /> : null}
            </header>
            {t.devanagari ? <p lang="sa" className="sanskrit whitespace-pre-line text-maroon-800" style={{ fontSize: `${size}rem` }}>{v.devanagari}</p> : null}
            {t.transliteration && v.transliteration ? <p lang="sa-Latn" className="mt-2 whitespace-pre-line italic leading-relaxed text-charcoal/80" style={{ fontSize: `${Math.max(0.9, size * 0.62)}rem` }}>{v.transliteration}</p> : null}
            {t.words && words.length ? (
              <dl className="mt-4 grid gap-x-4 gap-y-2 border-t border-sand pt-3 text-sm sm:grid-cols-2">
                {words.map((w, i) => (
                  <div key={i} className="flex flex-wrap gap-x-2">
                    <dt className="sanskrit text-maroon-700">{w.word}</dt>
                    {w.transliteration ? <dd className="italic text-muted">{w.transliteration}</dd> : null}
                    <dd className="text-charcoal">— {w.meaning}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {t.translation && main.length ? (
              <div className="mt-4 space-y-2 border-t border-sand pt-3">
                {main.map((x) => <p key={x.id} className={cn("leading-relaxed", x.language === "hi" && "sanskrit")}>{x.content}{x.author ? <span className="ml-1 text-xs text-muted">— {x.author}</span> : null}</p>)}
              </div>
            ) : null}
            {t.commentary && extra.length ? (
              <div className="mt-4 space-y-3 border-t border-sand pt-3">
                {extra.map((x) => (
                  <div key={x.id}>
                    <p className="text-xs font-semibold uppercase tracking-wider text-saffron-700">{KIND_LABEL[x.kind] ?? x.kind}{x.author ? ` · ${x.author}` : ""}</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-charcoal/90">{x.content}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {t.notes && v.pronunciationNotes ? (
              <p className="mt-4 rounded-lg bg-cream/70 px-3 py-2 text-sm text-charcoal/85"><span className="font-semibold text-maroon-700">Pronunciation: </span>{v.pronunciationNotes}</p>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
