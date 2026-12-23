import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { CsvImport } from "@/components/admin/csv-import";
import { CSV_COLUMNS } from "@/lib/import/lessons-csv";

export const metadata = { title: "Bulk import" };

const HELP: Record<string, string> = {
  course_slug: "Required. Existing course slug — or a new one (then also give course_title and category_slug; it is created as a draft).",
  module_title: "Required. Created if the course has no module with this title.",
  lesson_title: "Required.",
  lesson_slug: "Optional. Matching slug updates the existing lesson instead of creating a new one (safe to re-run).",
  lesson_order: "Optional whole number; otherwise appended in file order.",
  video_provider: "external, mux, cloudflare or s3.",
  video_ref: "external: https URL (.m3u8 or .mp4) · mux: asset id · cloudflare: video uid · s3: object key.",
  duration_min: "Minutes (decimals allowed). Replaced by the real duration when the provider reports it.",
  is_preview: "yes/no — free preview lesson.",
  status: "PUBLISHED (default) or DRAFT.",
};

export default async function ImportPage() {
  await requirePermissionPage("content:manage");
  return (
    <div className="max-w-5xl space-y-6">
      <AdminHeader title="Bulk import" description="Create modules and lessons and register already-uploaded videos from a spreadsheet — ideal for loading hundreds of hours at once." />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <CsvImport />
        <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5 text-sm">
          <h2 className="mb-2 font-display text-xl text-maroon-800">Columns</h2>
          <dl className="space-y-2">{CSV_COLUMNS.map((c) => <div key={c}><dt className="font-mono text-xs text-maroon-800">{c}</dt>{HELP[c] ? <dd className="text-xs text-muted">{HELP[c]}</dd> : null}</div>)}</dl>
          <p className="mt-4 text-xs text-muted">Workflow for large libraries: upload videos to Mux/Cloudflare (or via the Video library), export their ids, fill the template in Google Sheets or Excel, then validate and import here. Nothing is written unless the whole file is valid.</p>
        </aside>
      </div>
    </div>
  );
}
