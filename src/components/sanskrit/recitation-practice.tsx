"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Shuffle } from "lucide-react";
import type { VerseData } from "@/lib/scripture";
import { Button } from "@/components/ui/button";

/**
 * Recitation practice: one verse at a time, lines revealed progressively so the learner
 * recites from memory before checking. Keyboard: ← → to move, space to reveal.
 */
export function RecitationPractice({ verses }: { verses: VerseData[] }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(1);
  const [translit, setTranslit] = useState(true);
  const v = verses[i];
  const lines = v ? v.devanagari.split("\n") : [];
  const tLines = v?.transliteration ? v.transliteration.split("\n") : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") { setI((x) => Math.min(verses.length - 1, x + 1)); setShown(1); }
      if (e.key === "ArrowLeft") { setI((x) => Math.max(0, x - 1)); setShown(1); }
      if (e.key === " ") { e.preventDefault(); setShown((s) => s + 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [verses.length]);

  if (!v) return <p className="text-sm text-muted">No texts to practise in this section yet.</p>;
  return (
    <div className="rounded-2xl border border-sand bg-parchment p-6 md:p-10">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{v.reference ?? `Text ${i + 1}`} · {i + 1} / {verses.length}</span>
        <span className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setTranslit((s) => !s)}>{translit ? <EyeOff /> : <Eye />}Transliteration</Button>
          <Button size="sm" variant="ghost" onClick={() => { setI(Math.floor(Math.random() * verses.length)); setShown(1); }}><Shuffle />Random</Button>
        </span>
      </div>
      <div className="mt-8 min-h-48 space-y-3 text-center">
        {lines.map((line, li) => (
          <div key={li} className={li < shown ? "animate-fade-up" : "select-none blur-md"} aria-hidden={li >= shown}>
            <p lang="sa" className="sanskrit text-2xl text-maroon-800 md:text-3xl">{line}</p>
            {translit && tLines[li] ? <p className="italic text-muted">{tLines[li]}</p> : null}
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button variant="outline" onClick={() => { setI((x) => Math.max(0, x - 1)); setShown(1); }} disabled={i === 0}><ChevronLeft />Previous</Button>
        {shown < lines.length ? <Button onClick={() => setShown((s) => s + 1)}>Reveal next line</Button> : <Button variant="secondary" onClick={() => setShown(1)}>Practise again</Button>}
        <Button variant="outline" onClick={() => { setI((x) => Math.min(verses.length - 1, x + 1)); setShown(1); }} disabled={i === verses.length - 1}>Next<ChevronRight /></Button>
      </div>
      <p className="mt-4 text-center text-xs text-muted">Recite each line aloud before revealing it. Keyboard: ← → to navigate, space to reveal.</p>
      {v.audioUrl ? <audio className="mx-auto mt-4 w-full max-w-md" controls src={v.audioUrl} preload="none" /> : null}
    </div>
  );
}
