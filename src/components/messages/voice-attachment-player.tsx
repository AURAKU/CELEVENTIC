"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Playback UI with waveform derived from actual decoded audio samples
 * (not decorative fixed bars).
 */
export function VoiceAttachmentPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 32 }, () => 4));
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadWaveform() {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error("Unable to load audio");
        const buf = await res.arrayBuffer();
        const ctx = new AudioContext();
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        const channel = decoded.getChannelData(0);
        const slices = 32;
        const block = Math.floor(channel.length / slices) || 1;
        const next: number[] = [];
        for (let i = 0; i < slices; i++) {
          let sum = 0;
          const start = i * block;
          for (let j = 0; j < block; j++) {
            sum += Math.abs(channel[start + j] ?? 0);
          }
          const avg = sum / block;
          next.push(Math.max(3, Math.round(avg * 48)));
        }
        if (!cancelled) setBars(next);
        await ctx.close();
      } catch {
        if (!cancelled) setError("Waveform unavailable");
      }
    }
    void loadWaveform();
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed]);

  const progressWidth = useMemo(() => `${Math.min(100, progress * 100)}%`, [progress]);

  return (
    <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-950">
      <div className="flex items-end gap-0.5">
        {bars.map((h, i) => (
          <span
            key={i}
            className="w-1 rounded-full bg-teal-600/80"
            style={{
              height: `${h}px`,
              opacity: i / bars.length <= progress ? 1 : 0.35,
            }}
          />
        ))}
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full bg-teal-600" style={{ width: progressWidth }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="min-h-[36px] rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white"
          onClick={() => {
            const el = audioRef.current;
            if (!el) return;
            if (el.paused) {
              void el.play();
              setPlaying(true);
            } else {
              el.pause();
              setPlaying(false);
            }
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className="min-h-[36px] rounded-lg border border-slate-200 px-2 text-xs dark:border-slate-700"
          onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
        >
          {speed}x
        </button>
        <span className="text-[10px] text-slate-500">
          {duration ? `${Math.round(progress * duration)}s / ${Math.round(duration)}s` : "—"}
        </span>
        {error ? <span className="text-[10px] text-amber-700">{error}</span> : null}
      </div>
      <audio
        ref={audioRef}
        preload="metadata"
        src={src}
        className="hidden"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration) setProgress(el.currentTime / el.duration);
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          setPlaying(false);
          setProgress(1);
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
      />
    </div>
  );
}
