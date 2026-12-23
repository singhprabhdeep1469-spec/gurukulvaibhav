import { assertPermission } from "@/lib/auth/guards";
import { CSV_COLUMNS } from "@/lib/import/lessons-csv";

export async function GET() {
  try {
    await assertPermission("content:manage");
  } catch {
    return new Response("Forbidden", { status: 403 });
  }
  const rows = [
    CSV_COLUMNS.join(","),
    'sri-rudram-namakam,,,Anuvaka 1,Anuvaka 1 — full recitation,anuvaka-1-recitation,1,"Slow, line-by-line recitation",external,https://cdn.example.com/rudram/a1/master.m3u8,18.5,yes,PUBLISHED',
    "sri-rudram-namakam,,,Anuvaka 1,Anuvaka 1 — svara practice,anuvaka-1-svara,2,,mux,MUX_ASSET_ID_HERE,12,no,DRAFT",
    "new-course-slug,My New Course,stotrams,Introduction,Welcome,welcome,1,,cloudflare,CLOUDFLARE_VIDEO_UID,5,yes,PUBLISHED",
  ];
  return new Response(rows.join("\n") + "\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="gurukul-lessons-template.csv"' } });
}
