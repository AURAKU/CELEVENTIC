"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

const PLAY_EVENT = "celeme-voice-play";

/**
 * Playback UI with waveform derived from actual decoded audio samples
 * (not decorative fixed bars).
 */
export function VoiceAttachmentPlayer({
  src,
  outgoing = false,
}: {
  src: string;
  outgoing?: boolean;
}) {
  const { t } = useLocale();
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 32 }, () => 4));
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [waveformRequested, setWaveformRequested] = useState(false);
  const [waveformNonce, setWaveformNonce] = useState(0);

  useEffect(() => {
    if (!waveformRequested) return;
    let cancelled = false;
    async function loadWaveform() {
      setLoading(true);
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
        if (!cancelled) {
          setBars(next);
          setError(null);
        }
        await ctx.close();
      } catch {
        if (!cancelled) setError(t("ecosystem.messages_voice_waveform_unavailable"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadWaveform();
    return () => {
      cancelled = true;
    };
  }, [src, t, waveformRequested, waveformNonce]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (!el) return;
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, []);

  useEffect(() => {
    function onOtherPlay(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === playerId) return;
      const el = audioRef.current;
      if (el && !el.paused) {
        el.pause();
        setPlaying(false);
      }
    }
    window.addEventListener(PLAY_EVENT, onOtherPlay);
    return () => window.removeEventListener(PLAY_EVENT, onOtherPlay);
  }, [playerId]);

  const progressWidth = useMemo(() => `${Math.min(100, progress * 100)}%`, [progress]);
  const elapsed = duration ? Math.round(progress * duration) : 0;
  const remaining = duration ? Math.max(0, Math.round(duration - elapsed)) : 0;

  function seek(ratio: number) {
    const el = audioRef.current;
    if (!el || !el.duration) return;
    el.currentTime = Math.max(0, Math.min(el.duration, ratio * el.duration));
    setProgress(el.currentTime / el.duration);
  }

  return (
    <div
      className={`mt-2 space-y-1.5 rounded-2xl border p-2.5 ${
        outgoing
          ? "border-teal-200 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/40"
          : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950"
      }`}
    >
      <button
        type="button"
        className="flex items-end gap-0.5"
        aria-label={t("ecosystem.messages_voice_seek")}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (!rect.width) return;
          seek((event.clientX - rect.left) / rect.width);
        }}
      >
        {bars.map((h, i) => (
          <span
            key={i}
            className={`w-1 rounded-full ${outgoing ? "bg-teal-700/80" : "bg-teal-600/80"}`}
            style={{
              height: `${h}px`,
              opacity: i / bars.length <= progress ? 1 : 0.35,
            }}
          />
        ))}
      </button>
      <label className="block">
        <span className="sr-only">{t("ecosystem.messages_voice_seek")}</span>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          className="h-2 w-full accent-teal-700"
          onChange={(e) => seek(Number(e.target.value) / 1000)}
        />
      </label>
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
              setWaveformRequested(true);
              window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: playerId }));
              void el.play().catch(() => {
                setError(t("ecosystem.messages_voice_playback_failed"));
                setPlaying(false);
              });
              setPlaying(true);
            } else {
              el.pause();
              setPlaying(false);
            }
          }}
        >
          {playing ? t("ecosystem.messages_voice_pause") : t("ecosystem.messages_voice_play")}
        </button>
        <button
          type="button"
          className="min-h-[36px] rounded-lg border border-slate-200 px-2 text-xs dark:border-slate-700"
          aria-label={t("ecosystem.messages_voice_speed", { speed: String(speed) })}
          onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
        >
          {speed}x
        </button>
        <span className="text-[10px] text-slate-500">
          {duration
            ? t("ecosystem.messages_voice_time", {
                elapsed: String(elapsed),
                remaining: String(remaining),
                duration: String(Math.round(duration)),
              })
            : loading
              ? t("ecosystem.messages_voice_loading")
              : "—"}
        </span>
        {error ? (
          <button
            type="button"
            className="text-[10px] font-semibold text-amber-700"
            onClick={() => {
              setError(null);
              setWaveformRequested(true);
              setWaveformNonce((current) => current + 1);
              const el = audioRef.current;
              if (el) {
                el.load();
              }
            }}
          >
            {error} · {t("ecosystem.messages_voice_retry")}
          </button>
        ) : null}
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
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(1);
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => setError(t("ecosystem.messages_voice_playback_failed"))}
      />
    </div>
  );
}
