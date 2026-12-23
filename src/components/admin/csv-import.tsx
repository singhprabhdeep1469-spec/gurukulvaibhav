"use client";
import { useActionState, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { importLessonsCsv, type ImportReport } from "@/server/actions/admin/import";
import type { ActionResult } from "@/lib/actions";

export function CsvImport() {
  const [state, action, pending] = useActionState<ActionResult<ImportReport>, FormData>(importLessonsCsv, { ok: true });
  const [csv, setCsv] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const report = state.ok ? state.data : undefined;
  const validated = report && !report.committed && report.errors.length === 0;
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); e.target.value = ""; }} />
          <Button type="button" variant="outline" onClick={() => file.current?.click()}><FileSpreadsheet />Load CSV file</Button>
          <a href="/admin/import/template" className="text-sm text-saffron-700 hover:underline">Download template</a>
        </div>
        <Textarea name="csv" value={csv} onChange={(e) => setCsv(e.target.value)} rows={12} className="font-mono text-xs" placeholder="course_slug,module_title,lesson_title,..." aria-label="CSV content" />
        <div className="flex gap-2">
          <Button type="submit" name="mode" value="validate" variant="outline" disabled={pending || !csv.trim()}>Validate</Button>
          <Button type="submit" name="mode" value="commit" disabled={pending || !validated}>{pending ? "Working…" : "Import"}</Button>
        </div>
        {!validated ? <p className="text-xs text-muted">Validate first — Import unlocks when the file has no problems. Edit the text above to fix rows.</p> : null}
      </form>
      {!state.ok ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.error}</p> : null}
      {report ? (
        <div className={`rounded-2xl border p-4 ${report.errors.length ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
          <p className="flex items-center gap-2 font-medium">{report.errors.length ? <CircleAlert className="size-4 text-red-700" /> : <CheckCircle2 className="size-4 text-emerald-700" />}{state.ok ? state.message : null}</p>
          {report.committed ? (
            <ul className="mt-2 text-sm">
              <li>Courses created: {report.summary.coursesCreated}</li>
              <li>Modules created: {report.summary.modulesCreated}</li>
              <li>Lessons created: {report.summary.lessonsCreated} · updated: {report.summary.lessonsUpdated}</li>
              <li>Videos registered: {report.summary.videosCreated}</li>
            </ul>
          ) : null}
          {report.errors.length ? <ul className="mt-2 max-h-72 overflow-y-auto text-sm">{report.errors.map((e, i) => <li key={i}><b>Line {e.line}:</b> {e.message}</li>)}</ul> : null}
        </div>
      ) : null}
    </div>
  );
}
