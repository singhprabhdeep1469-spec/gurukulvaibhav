"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type Hls from "hls.js";
import {
  Captions,
  CaptionsOff,
  FastForward,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn, formatTimestamp } from "@/lib/utils";

export type PlayerHandle = { seek: (sec: number) => void; currentTime: () => number; pause: () => void };

type PlaybackSource = {
  src: string;
  type: "application/x-mpegURL" | "video/mp4";
  poster?: string;
  captions: { language: string; label: string; src: string; isDefault: boolean }[];
  resumeAt: number;
  durationSec: number;
};

type Props = {
  lessonId: string;
  signedIn: boolean;
  bookmarks?: { id: string; positionSec: number; label: string | null }[];
  autoplayNext: boolean;
  defaultRate?: number;
  nextLesson?: { title: string; href: string } | null;
  onTime?: (sec: number) => void;
  onProgress?: (p: { percent: number; completed: boolean; certificate: { code: string } | null }) => void;
  onNavigate?: (href: string) => void;
};

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const HEARTBEAT_MS = 15000;

export const VideoPlayer = forwardRef<PlayerHandle, Props>(function VideoPlayer(
  { lessonId, signedIn, bookmarks = [], autoplayNext, defaultRate = 1, nextLesson, onTime, onProgress, onNavigate },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const watchedRef = useRef(0); // seconds of real playback not yet reported
  const lastTickRef = useRef<number | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [source, setSource] = useState<PlaybackSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(defaultRate);
  const [levels, setLevels] = useState<{ index: number; height: number; bitrate: number }[]>([]);
  const [level, setLevel] = useState(-1); // -1 = auto
  const [activeLevelHeight, setActiveLevelHeight] = useState<number | null>(null);
  const [captionLang, setCaptionLang] = useState<string | null>(null);
  const [menu, setMenu] = useState<null | "settings">(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const [pipSupported, setPipSupported] = useState(false);
  useEffect(() => setPipSupported("pictureInPictureEnabled" in document && document.pictureInPictureEnabled), []);

  useImperativeHandle(ref, () => ({
    seek: (sec) => {
      const v = videoRef.current;
      if (!v) return;
      v.currentTime = sec;
      void v.play().catch(() => {});
    },
    currentTime: () => videoRef.current?.currentTime ?? 0,
    pause: () => videoRef.current?.pause(),
  }));

  // ── Progress heartbeat ──
  const sendProgress = useCallback(
    (opts: { ended?: boolean; beacon?: boolean } = {}) => {
      const v = videoRef.current;
      if (!signedIn || !v) return;
      const delta = Math.round(watchedRef.current);
      if (delta < 1 && !opts.ended) return;
      watchedRef.current -= delta;
      const body = JSON.stringify({ lessonId, positionSec: Math.floor(v.currentTime), watchedDeltaSec: delta, durationSec: Number.isFinite(v.duration) ? v.duration : undefined, ended: Boolean(opts.ended) });
      if (opts.beacon && navigator.sendBeacon) {
        navigator.sendBeacon("/api/progress", new Blob([body], { type: "text/plain" }));
        return;
      }
      fetch("/api/progress", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && onProgress?.(d))
        .catch(() => {});
    },
    [lessonId, signedIn, onProgress],
  );

  // ── Load source ──
  useEffect(() => {
    let cancelled = false;
    setSource(null);
    setError(null);
    setWaiting(true);
    fetch(`/api/lessons/${lessonId}/playback`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Unable to load video");
        return d as PlaybackSource;
      })
      .then((d) => !cancelled && setSource(d))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  // ── Attach media (hls.js where native HLS is unavailable) ──
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !source) return;
    let destroyed = false;
    const start = () => {
      if (source.resumeAt > 5 && (!source.durationSec || source.resumeAt < source.durationSec - 10)) video.currentTime = source.resumeAt;
      video.playbackRate = rate;
    };
    video.addEventListener("loadedmetadata", start, { once: true });

    const isHls = source.type === "application/x-mpegURL";
    if (isHls && !video.canPlayType("application/vnd.apple.mpegurl")) {
      import("hls.js").then(({ default: HlsCtor }) => {
        if (destroyed) return;
        if (!HlsCtor.isSupported()) {
          setError("Your browser cannot play this stream.");
          return;
        }
        const hls = new HlsCtor({ capLevelToPlayerSize: true, startLevel: -1, maxBufferLength: 30 });
        hlsRef.current = hls;
        hls.loadSource(source.src);
        hls.attachMedia(video);
        hls.on(HlsCtor.Events.MANIFEST_PARSED, (_e, data) => {
          setLevels(data.levels.map((l, index) => ({ index, height: l.height, bitrate: l.bitrate })).sort((a, b) => b.height - a.height));
        });
        hls.on(HlsCtor.Events.LEVEL_SWITCHED, (_e, data) => setActiveLevelHeight(hls.levels[data.level]?.height ?? null));
        hls.on(HlsCtor.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else setError("Playback error. Please reload the page.");
        });
      });
    } else {
      video.src = source.src;
    }
    return () => {
      destroyed = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
      setLevels([]);
      video.removeAttribute("src");
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  // ── Heartbeat + unload flush ──
  useEffect(() => {
    const id = setInterval(() => {
      if (!videoRef.current?.paused) sendProgress();
    }, HEARTBEAT_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") sendProgress({ beacon: true });
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      sendProgress({ beacon: true });
    };
  }, [sendProgress]);

  // ── Captions ──
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    for (const track of Array.from(v.textTracks)) track.mode = track.language === captionLang ? "showing" : "disabled";
  }, [captionLang, source]);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // ── Autoplay-next countdown ──
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      if (nextLesson) onNavigate?.(nextLesson.href);
      setCountdown(null);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, nextLesson, onNavigate]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  }, []);
  const skip = useCallback((s: number) => {
    const v = videoRef.current;
    if (v) v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.5, v.currentTime + s));
  }, []);
  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  }, []);
  const changeRate = (r: number) => {
    setRate(r);
    if (videoRef.current) videoRef.current.playbackRate = r;
  };
  const changeLevel = (l: number) => {
    setLevel(l);
    if (hlsRef.current) hlsRef.current.currentLevel = l;
  };

  // ── Keyboard shortcuts (when focus is not in a form field) ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const v = videoRef.current;
      if (!v) return;
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
        case "j":
          skip(e.key === "j" ? -10 : -5);
          break;
        case "ArrowRight":
        case "l":
          skip(e.key === "l" ? 10 : 5);
          break;
        case "f":
          toggleFullscreen();
          break;
        case "m":
          v.muted = !v.muted;
          break;
        case "c":
          if (source?.captions.length) setCaptionLang((c) => (c ? null : source.captions[0]!.language));
          break;
        case ">":
          changeRate(RATES[Math.min(RATES.length - 1, RATES.indexOf(rate) + 1)] ?? rate);
          break;
        case "<":
          changeRate(RATES[Math.max(0, RATES.indexOf(rate) - 1)] ?? rate);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const showControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControlsVisible(false);
    }, 2800);
  };

  const pct = duration ? (time / duration) * 100 : 0;
  const levelLabel = level === -1 ? `Auto${activeLevelHeight ? ` (${activeLevelHeight}p)` : ""}` : `${levels.find((l) => l.index === level)?.height}p`;

  return (
    <div
      ref={containerRef}
      className={cn("group/player relative aspect-video w-full overflow-hidden bg-ink text-ivory select-none", fullscreen ? "rounded-none" : "rounded-2xl", !controlsVisible && "cursor-none")}
      onMouseMove={showControls}
      onMouseLeave={() => playing && setControlsVisible(false)}
    >
      <video
        ref={videoRef}
        className="size-full bg-black"
        playsInline
        poster={source?.poster}
        crossOrigin="anonymous"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => {
          setPlaying(true);
          setCountdown(null);
          lastTickRef.current = null;
          showControls();
        }}
        onPause={() => {
          setPlaying(false);
          setControlsVisible(true);
          sendProgress();
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setTime(v.currentTime);
          onTime?.(v.currentTime);
          // Count only real, continuous playback towards learning time.
          if (!v.paused && !v.seeking) {
            const now = v.currentTime;
            if (lastTickRef.current !== null) {
              const d = now - lastTickRef.current;
              if (d > 0 && d < 2 * Math.max(1, v.playbackRate)) watchedRef.current += d / Math.max(1, v.playbackRate);
            }
            lastTickRef.current = now;
          }
          if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1));
        }}
        onSeeking={() => (lastTickRef.current = null)}
        onEnded={() => {
          sendProgress({ ended: true });
          if (autoplayNext && nextLesson) setCountdown(5);
        }}
      >
        {source?.captions.map((c) => <track key={c.language} kind="subtitles" srcLang={c.language} label={c.label} src={c.src} default={false} />)}
      </video>

      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/90 p-6 text-center">
          <p className="max-w-sm text-sm text-ivory/85">{error}</p>
          {!signedIn ? <a href={`/login?callbackUrl=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`} className="rounded-full bg-saffron-600 px-4 py-2 text-sm">Sign in</a> : null}
        </div>
      ) : waiting && !playing ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><Loader2 className="size-10 animate-spin text-gold-300" /></div>
      ) : null}

      {!playing && !waiting && !error && countdown === null ? (
        <button type="button" onClick={togglePlay} aria-label="Play" className="absolute left-1/2 top-1/2 flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-saffron-600/90 shadow-2xl transition hover:scale-105 hover:bg-saffron-600 cursor-pointer">
          <Play className="ml-1 size-9 fill-current" />
        </button>
      ) : null}

      {countdown !== null && nextLesson ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink/85 p-6 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-gold-300">Up next in {countdown}s</p>
          <p className="max-w-md font-display text-2xl">{nextLesson.title}</p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setCountdown(null)} className="rounded-full border border-ivory/30 px-4 py-2 text-sm hover:bg-ivory/10 cursor-pointer">Cancel</button>
            <button type="button" onClick={() => onNavigate?.(nextLesson.href)} className="inline-flex items-center gap-2 rounded-full bg-saffron-600 px-4 py-2 text-sm hover:bg-saffron-700 cursor-pointer"><SkipForward className="size-4" />Play now</button>
          </div>
        </div>
      ) : null}

      {/* Controls */}
      <div className={cn("absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-2 pt-10 transition-opacity duration-300 sm:px-4", controlsVisible || !playing ? "opacity-100" : "pointer-events-none opacity-0")}>
        {/* Seek bar */}
        <div
          className="group/seek relative mb-2 h-4 cursor-pointer"
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={formatTimestamp(time)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") skip(-5);
            if (e.key === "ArrowRight") skip(5);
          }}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
            setHover({ x, t: (x / r.width) * duration });
          }}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (videoRef.current && duration) videoRef.current.currentTime = ((e.clientX - r.left) / r.width) * duration;
          }}
        >
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ivory/25 transition-all group-hover/seek:h-1.5">
            <div className="absolute inset-y-0 left-0 rounded-full bg-ivory/35" style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-saffron-500" style={{ width: `${pct}%` }} />
            {bookmarks.map((b) => (
              <span key={b.id} title={b.label ?? formatTimestamp(b.positionSec)} className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-300 ring-1 ring-black/40" style={{ left: `${duration ? (b.positionSec / duration) * 100 : 0}%` }} />
            ))}
          </div>
          <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-saffron-400 opacity-0 shadow transition-opacity group-hover/seek:opacity-100" style={{ left: `${pct}%` }} />
          {hover ? <span className="absolute -top-7 -translate-x-1/2 rounded bg-black/80 px-1.5 py-0.5 text-xs tabular-nums" style={{ left: hover.x }}>{formatTimestamp(hover.t)}</span> : null}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <IconBtn label={playing ? "Pause (k)" : "Play (k)"} onClick={togglePlay}>{playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}</IconBtn>
          <IconBtn label="Back 10 seconds (j)" onClick={() => skip(-10)}><RotateCcw /></IconBtn>
          <IconBtn label="Forward 10 seconds (l)" onClick={() => skip(10)}><RotateCw /></IconBtn>
          <div className="group/vol flex items-center">
            <IconBtn label={muted ? "Unmute (m)" : "Mute (m)"} onClick={() => videoRef.current && (videoRef.current.muted = !videoRef.current.muted)}>{muted || volume === 0 ? <VolumeX /> : <Volume2 />}</IconBtn>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => {
                const v = videoRef.current;
                if (!v) return;
                v.volume = Number(e.target.value);
                v.muted = v.volume === 0;
              }}
              className="hidden w-0 accent-saffron-500 transition-all group-hover/vol:w-20 sm:block"
            />
          </div>
          <span className="ml-1 text-xs tabular-nums text-ivory/85 sm:text-sm">{formatTimestamp(time)} / {formatTimestamp(duration || source?.durationSec || 0)}</span>
          <span className="flex-1" />
          {rate !== 1 ? <span className="hidden rounded bg-ivory/15 px-1.5 py-0.5 text-xs sm:inline"><FastForward className="mr-0.5 inline size-3" />{rate}×</span> : null}
          {source?.captions.length ? (
            <IconBtn label="Captions (c)" onClick={() => setCaptionLang((c) => (c ? null : source.captions.find((x) => x.isDefault)?.language ?? source.captions[0]!.language))}>{captionLang ? <Captions /> : <CaptionsOff />}</IconBtn>
          ) : null}
          <div className="relative">
            <IconBtn label="Settings" onClick={() => setMenu((m) => (m ? null : "settings"))}><Settings className={cn("transition-transform", menu && "rotate-45")} /></IconBtn>
            {menu ? (
              <div className="absolute bottom-12 right-0 w-60 rounded-xl border border-ivory/10 bg-black/90 p-2 text-sm shadow-2xl backdrop-blur" onMouseLeave={() => setMenu(null)}>
                <p className="px-2 pb-1 pt-1 text-[11px] uppercase tracking-wider text-ivory/50">Speed</p>
                <div className="grid grid-cols-3 gap-1 px-1">
                  {RATES.map((r) => (
                    <button key={r} type="button" onClick={() => changeRate(r)} className={cn("rounded-md px-2 py-1 text-xs cursor-pointer", r === rate ? "bg-saffron-600" : "hover:bg-ivory/10")}>{r}×</button>
                  ))}
                </div>
                {levels.length > 1 ? (
                  <>
                    <p className="px-2 pb-1 pt-3 text-[11px] uppercase tracking-wider text-ivory/50">Quality · {levelLabel}</p>
                    <div className="flex flex-col px-1">
                      <button type="button" onClick={() => changeLevel(-1)} className={cn("rounded-md px-2 py-1 text-left text-xs cursor-pointer", level === -1 ? "bg-saffron-600" : "hover:bg-ivory/10")}>Auto</button>
                      {levels.map((l) => (
                        <button key={l.index} type="button" onClick={() => changeLevel(l.index)} className={cn("rounded-md px-2 py-1 text-left text-xs cursor-pointer", level === l.index ? "bg-saffron-600" : "hover:bg-ivory/10")}>{l.height}p <span className="text-ivory/50">· {(l.bitrate / 1e6).toFixed(1)} Mbps</span></button>
                      ))}
                    </div>
                  </>
                ) : null}
                {source && source.captions.length > 1 ? (
                  <>
                    <p className="px-2 pb-1 pt-3 text-[11px] uppercase tracking-wider text-ivory/50">Subtitles</p>
                    <div className="flex flex-col px-1">
                      <button type="button" onClick={() => setCaptionLang(null)} className={cn("rounded-md px-2 py-1 text-left text-xs cursor-pointer", !captionLang ? "bg-saffron-600" : "hover:bg-ivory/10")}>Off</button>
                      {source.captions.map((c) => (
                        <button key={c.language} type="button" onClick={() => setCaptionLang(c.language)} className={cn("rounded-md px-2 py-1 text-left text-xs cursor-pointer", captionLang === c.language ? "bg-saffron-600" : "hover:bg-ivory/10")}>{c.label}</button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          {pipSupported ? (
            <IconBtn label="Picture in picture" onClick={() => { const v = videoRef.current; if (!v) return; if (document.pictureInPictureElement) void document.exitPictureInPicture(); else void v.requestPictureInPicture?.().catch(() => {}); }}><PictureInPicture2 /></IconBtn>
          ) : null}
          <IconBtn label={fullscreen ? "Exit fullscreen (f)" : "Fullscreen (f)"} onClick={toggleFullscreen}>{fullscreen ? <Minimize /> : <Maximize />}</IconBtn>
        </div>
      </div>
    </div>
  );
});

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="inline-flex size-9 items-center justify-center rounded-full text-ivory/90 transition hover:bg-ivory/15 hover:text-ivory cursor-pointer [&_svg]:size-[1.15rem]">
      {children}
    </button>
  );
}
