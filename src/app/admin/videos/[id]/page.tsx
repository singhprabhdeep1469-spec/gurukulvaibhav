import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshCw, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { UploadField } from "@/components/admin/upload-field";
import { VideoPreview } from "@/components/admin/video-preview";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { addCaption, deleteCaption, deleteVideo, syncVideo, updateVideo } from "@/server/actions/admin/videos";
import { formatDuration } from "@/lib/utils";

export const metadata = { title: "Video" };

export default async function VideoDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePermissionPage("content:manage");
  const v = await db.videoAsset.findUnique({ where: { id: (await params).id }, include: { captions: true, lessons: { include: { course: { select: { id: true, title: true } } } } } });
  if (!v) notFound();
  return (
    <div className="max-w-5xl space-y-6">
      <AdminHeader
        title={v.title}
        back={{ href: "/admin/videos", label: "Video library" }}
        description={`${v.provider.toLowerCase()} · ${formatDuration(v.durationSec)}${v.sizeBytes ? ` · ${(Number(v.sizeBytes) / 1024 / 1024).toFixed(0)} MB` : ""}`}
        actions={
          <>
            <ActionButton size="sm" variant="outline" action={syncVideo.bind(null, v.id)}><RefreshCw />Refresh status</ActionButton>
            <ActionButton size="sm" variant="destructive" confirm="Delete this video from the library and the provider?" action={deleteVideo.bind(null, v.id)}><Trash2 />Delete</ActionButton>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {v.status === "READY" ? <VideoPreview assetId={v.id} /> : <div className="flex aspect-video items-center justify-center rounded-xl bg-charcoal text-ivory/80"><Badge variant="gold">{v.status.toLowerCase().replace("_", " ")}</Badge></div>}
          {v.errorMessage ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{v.errorMessage}</p> : null}
          <dl className="grid grid-cols-2 gap-2 text-xs text-muted">
            <dt>Provider asset</dt><dd className="truncate font-mono">{v.providerAssetId ?? "—"}</dd>
            <dt>Playback id</dt><dd className="truncate font-mono">{v.playbackId ?? "—"}</dd>
            {v.sourceUrl ? <><dt>Source URL</dt><dd className="truncate font-mono">{v.sourceUrl}</dd></> : null}
            <dt>Signed playback</dt><dd>{v.requireSignedUrls && v.provider !== "EXTERNAL" ? "yes" : "no"}</dd>
          </dl>
        </div>
        <div className="space-y-6">
          <section className="rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">Details</h2>
            <AdminForm action={updateVideo.bind(null, v.id)}>
              <Field label="Title" htmlFor="title"><Input id="title" name="title" defaultValue={v.title} required /></Field>
              <Field label="Duration (minutes)" htmlFor="durationMin" hint="Updates every lesson using this video."><Input id="durationMin" name="durationMin" type="number" step="0.1" min={0} defaultValue={Math.round((v.durationSec / 60) * 10) / 10} /></Field>
              {v.provider === "EXTERNAL" ? <Field label="Source URL" htmlFor="sourceUrl"><Input id="sourceUrl" name="sourceUrl" defaultValue={v.sourceUrl ?? ""} /></Field> : null}
              <Field label="Poster image"><UploadField kind="cover" name="thumbnailUrl" defaultValue={v.thumbnailUrl} accept="image/*" image /></Field>
            </AdminForm>
          </section>
          <section className="rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">Used in</h2>
            {v.lessons.length ? <ul className="space-y-1 text-sm">{v.lessons.map((l) => <li key={l.id}><Link className="hover:underline" href={`/admin/courses/${l.course.id}/lessons/${l.id}`}>{l.course.title} › {l.title}</Link></li>)}</ul> : <p className="text-sm text-muted">Not attached to any lesson yet. Choose it in a lesson&apos;s settings.</p>}
          </section>
        </div>
      </div>
      <section className="rounded-2xl border border-sand bg-parchment p-5">
        <h2 className="mb-3 font-display text-xl text-maroon-800">Captions / subtitles</h2>
        {v.captions.length ? (
          <ul className="mb-4 divide-y divide-sand rounded-xl border border-sand bg-white/60 text-sm">
            {v.captions.map((c) => <li key={c.id} className="flex items-center gap-3 px-4 py-2"><Badge variant="outline">{c.language}</Badge><span className="flex-1">{c.label}{c.isDefault ? " (default)" : ""}</span><ActionButton size="sm" variant="ghost" aria-label={`Remove ${c.label}`} action={deleteCaption.bind(null, c.id)}><Trash2 /></ActionButton></li>)}
          </ul>
        ) : null}
        <AdminForm action={addCaption.bind(null, v.id)} submitLabel="Add captions" resetOnSuccess className="grid gap-3 md:grid-cols-3">
          <Field label="Language code" htmlFor="cl"><Input id="cl" name="language" placeholder="en" required /></Field>
          <Field label="Label" htmlFor="cll"><Input id="cll" name="label" placeholder="English" required /></Field>
          <Field label="WebVTT file (.vtt)"><UploadField kind="caption" name="storageKey" accept=".vtt,text/vtt" /></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox name="isDefault" />Show by default</label>
        </AdminForm>
      </section>
    </div>
  );
}
