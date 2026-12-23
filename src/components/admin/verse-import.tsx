"use client";
import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Textarea } from "@/components/ui/input";
import { importVerses } from "@/server/actions/admin/scripture";
import type { ActionResult } from "@/lib/actions";

type R = ActionResult<{ errors: { line: number; message: string }[]; count: number; committed: boolean }>;

export function VerseImport({ collectionId }: { collectionId: string }) {
  const [state, action, pending] = useActionState<R, FormData>(importVerses.bind(null, collectionId), { ok: true });
  const [csv, setCsv] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const d = state.ok ? state.data : undefined;
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted">Columns: <code>section</code> (e.g. <code>Chapter 2</code> or <code>Namakam / Anuvaka 1</code>), <code>reference</code>, <code>number</code>, <code>devanagari</code>*, <code>transliteration</code>, <code>pronunciation_notes</code>, <code>translation_en</code>, <code>translation_hi</code> (any <code>translation_xx</code>), <code>words_en</code> as <code>word|translit|meaning; …</code>, <code>source</code>. Rows with an existing reference are updated.</p>
      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); e.target.value = ""; }} />
      <Button type="button" size="sm" variant="outline" onClick={() => file.current?.click()}>Load CSV file</Button>
      <Textarea name="csv" value={csv} onChange={(e) => setCsv(e.target.value)} rows={8} className="font-mono text-xs" aria-label="Verses CSV" />
      <label className="flex items-center gap-2 text-sm"><Checkbox name="isPlaceholder" defaultChecked />Mark imported verses as unverified (shows a notice to students until a scholar reviews them)</label>
      <div className="flex gap-2">
        <Button type="submit" name="mode" value="validate" variant="outline" size="sm" disabled={pending || !csv.trim()}>Validate</Button>
        <Button type="submit" name="mode" value="commit" size="sm" disabled={pending || !d || d.committed || d.errors.length > 0}>Import</Button>
      </div>
      {!state.ok ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.ok && state.message ? <p className="text-sm font-medium">{state.message}</p> : null}
      {d?.errors.length ? <ul className="max-h-52 overflow-y-auto text-sm text-red-800">{d.errors.map((e, i) => <li key={i}>Line {e.line}: {e.message}</li>)}</ul> : null}
    </form>
  );
}
