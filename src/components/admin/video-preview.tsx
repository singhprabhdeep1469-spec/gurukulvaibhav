"use client";
import { useEffect, useRef, useState } from "react";

export function VideoPreview({ assetId }: { assetId: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let hls: { destroy(): void } | null = null;
    (async () => {
      const res = await fetch(`/api/admin/videos/${assetId}/playback`);
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Preview unavailable");
      const video = ref.current!;
      if (data.type === "application/x-mpegURL" && !video.canPlayType("application/vnd.apple.mpegurl")) {
        const Hls = (await import("hls.js")).default;
        const h = new Hls();
        h.loadSource(data.src);
        h.attachMedia(video);
        hls = h;
      } else video.src = data.src;
    })().catch(() => setError("Preview unavailable"));
    return () => hls?.destroy();
  }, [assetId]);
  if (error) return <div className="flex aspect-video items-center justify-center rounded-xl bg-charcoal text-sm text-ivory/70">{error}</div>;
  return <video ref={ref} controls className="aspect-video w-full rounded-xl bg-black" />;
}
