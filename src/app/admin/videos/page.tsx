import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { VideoUploader } from "@/components/admin/video-uploader";
import { Badge, Table } from "@/components/ui/misc";
import { Field, Input } from "@/components/ui/input";
import { addExternalVideo } from "@/server/actions/admin/videos";
import { formatDuration } from "@/lib/utils";

export const metadata = { title: "Video library" };

const STATUS_BADGE = { READY: "success", PROCESSING: "gold", WAITING_UPLOAD: "muted", ERRORED: "danger" } as const;

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; unused?: string; page?: string }> }) {
  await requirePermissionPage("content:manage");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.VideoAssetWhereInput = {
    ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { originalFilename: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.status && sp.status in STATUS_BADGE ? { status: sp.status as keyof typeof STATUS_BADGE } : {}),
    ...(sp.unused ? { lessons: { none: {} } } : {}),
  };
  const [videos, total, agg] = await Promise.all([
    db.videoAsset.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { _count: { select: { lessons: true, captions: true } } } }),
    db.videoAsset.count({ where }),
    db.videoAsset.aggregate({ _sum: { durationSec: true }, _count: true }),
  ]);
  return (
    <div className="space-y-6">
      <AdminHeader title="Video library" description={`${agg._count} videos · ${formatDuration(agg._sum.durationSec ?? 0)} total · new uploads go to ${env().VIDEO_PROVIDER.toUpperCase()}`} />
      <VideoUploader />
      <details className="rounded-2xl border border-sand bg-parchment p-5">
        <summary className="cursor-pointer font-medium">Add an already-hosted video by URL (HLS .m3u8 or MP4)</summary>
        <AdminForm action={addExternalVideo} submitLabel="Add video" className="mt-4 grid gap-3 md:grid-cols-3">
          <Field label="Title" htmlFor="ext-title"><Input id="ext-title" name="title" required /></Field>
          <Field label="URL" htmlFor="ext-url"><Input id="ext-url" name="sourceUrl" required placeholder="https://cdn.example.com/video/master.m3u8" /></Field>
          <Field label="Duration (minutes)" htmlFor="ext-dur"><Input id="ext-dur" name="durationMin" type="number" step="0.1" min={0} /></Field>
        </AdminForm>
      </details>
      <SearchBox defaultValue={sp.q} placeholder="Search by title or filename">
        <select name="status" defaultValue={sp.status ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All statuses</option>{Object.keys(STATUS_BADGE).map((s) => <option key={s} value={s}>{s.toLowerCase().replace("_", " ")}</option>)}</select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="unused" value="1" defaultChecked={Boolean(sp.unused)} />Not used by any lesson</label>
      </SearchBox>
      <Table>
        <thead><tr><th>Title</th><th>Provider</th><th>Status</th><th>Duration</th><th>Lessons</th><th>Captions</th><th>Added</th></tr></thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id}>
              <td><Link className="font-medium text-maroon-800 hover:underline" href={`/admin/videos/${v.id}`}>{v.title}</Link>{v.originalFilename ? <div className="text-xs text-muted">{v.originalFilename}</div> : null}</td>
              <td>{v.provider.toLowerCase()}</td>
              <td><Badge variant={STATUS_BADGE[v.status]}>{v.status.toLowerCase().replace("_", " ")}</Badge></td>
              <td>{formatDuration(v.durationSec)}</td>
              <td>{v._count.lessons}</td>
              <td>{v._count.captions}</td>
              <td className="whitespace-nowrap text-xs">{v.createdAt.toLocaleDateString("en-IN")}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="flex justify-between text-sm">
        <span className="text-muted">{total} matching</span>
        <span className="flex gap-3">
          {page > 1 ? <Link className="text-saffron-700" href={{ query: { ...sp, page: page - 1 } }}>← Previous</Link> : null}
          {page * 50 < total ? <Link className="text-saffron-700" href={{ query: { ...sp, page: page + 1 } }}>Next →</Link> : null}
        </span>
      </div>
    </div>
  );
}
