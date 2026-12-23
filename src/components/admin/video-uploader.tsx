"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, Film, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { createVideoUpload, finishVideoUpload, markVideoUploadFailed } from "@/server/actions/admin/videos";
import type { DirectUpload } from "@/lib/video/types";

type Job = { id: string; file: File; title: string; progress: number; state: "queued" | "uploading" | "processing" | "done" | "error"; error?: string; assetId?: string };

/** Reads the duration from the file locally so lesson lengths are right before processing completes. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    const url = URL.createObjectURL(file);
    const done = (d: number | null) => { URL.revokeObjectURL(url); resolve(d); };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
    v.src = url;
  });
}

function xhrUpload(up: DirectUpload, file: File, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(up.method === "POST_FORM" ? "POST" : "PUT", up.uploadUrl);
    for (const [k, v] of Object.entries(up.headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (HTTP ${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    if (up.method === "POST_FORM") {
      const fd = new FormData();
      fd.append("file", file);
      xhr.send(fd);
    } else xhr.send(file);
  });
}

async function tusUpload(up: DirectUpload, file: File, onProgress: (p: number) => void) {
  const tus = await import("tus-js-client");
  await new Promise<void>((resolve, reject) => {
    const u = new tus.Upload(file, {
      uploadUrl: up.uploadUrl,
      chunkSize: 50 * 1024 * 1024,
      retryDelays: [0, 3000, 10000, 30000],
      onProgress: (sent, total) => onProgress((sent / total) * 100),
      onError: reject,
      onSuccess: () => resolve(),
    });
    u.start();
  });
}

export function VideoUploader() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [running, setRunning] = useState(false);
  const patch = (id: string, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));

  const run = async (list: Job[]) => {
    setRunning(true);
    for (const job of list) {
      try {
        patch(job.id, { state: "uploading" });
        const duration = await readDuration(job.file);
        const r = await createVideoUpload({ title: job.title, filename: job.file.name, sizeBytes: job.file.size, contentType: job.file.type || "video/mp4" });
        if (!r.ok) throw new Error(r.error);
        const { assetId, upload } = r.data!;
        patch(job.id, { assetId });
        try {
          if (upload.method === "TUS") await tusUpload(upload, job.file, (p) => patch(job.id, { progress: p }));
          else await xhrUpload(upload, job.file, (p) => patch(job.id, { progress: p }));
        } catch (e) {
          await markVideoUploadFailed(assetId, e instanceof Error ? e.message : "Upload failed");
          throw e;
        }
        patch(job.id, { state: "processing", progress: 100 });
        const f = await finishVideoUpload(assetId, duration);
        if (!f.ok) throw new Error(f.error);
        patch(job.id, { state: "done" });
      } catch (e) {
        patch(job.id, { state: "error", error: e instanceof Error ? e.message : "Upload failed" });
      }
    }
    setRunning(false);
    router.refresh();
  };

  return (
    <div className="rounded-2xl border-2 border-dashed border-gold-400/70 bg-parchment p-6">
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          const next = files.map((file) => ({ id: crypto.randomUUID(), file, title: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), progress: 0, state: "queued" as const }));
          setJobs((j) => [...j, ...next]);
          e.target.value = "";
          void run(next);
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        <UploadCloud className="size-10 text-saffron-600" />
        <div className="flex-1">
          <p className="font-medium">Upload videos</p>
          <p className="text-sm text-muted">Select one or many files. They go straight to the video provider; large files resume automatically if the connection drops. Keep this tab open until uploads finish.</p>
        </div>
        <Button onClick={() => input.current?.click()} disabled={running}>{running ? <Loader2 className="animate-spin" /> : <Film />}Choose files</Button>
      </div>
      {jobs.length ? (
        <ul className="mt-5 space-y-3">
          {jobs.map((j) => (
            <li key={j.id} className="rounded-xl bg-white/70 p-3 text-sm">
              <div className="flex items-center gap-2">
                {j.state === "done" ? <CheckCircle2 className="size-4 text-emerald-600" /> : j.state === "error" ? <CircleAlert className="size-4 text-red-600" /> : <Loader2 className="size-4 animate-spin text-saffron-600" />}
                <span className="flex-1 truncate">{j.title}</span>
                <span className="text-xs text-muted">{(j.file.size / 1024 / 1024).toFixed(1)} MB · {j.state}</span>
              </div>
              {j.state === "uploading" ? <Progress value={j.progress} className="mt-2" /> : null}
              {j.error ? <p className="mt-1 text-xs text-red-700">{j.error}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
