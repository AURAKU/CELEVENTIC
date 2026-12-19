"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import { VoiceAttachmentPlayer } from "@/components/messages/voice-attachment-player";

type RecorderHandle = {
  recorder: MediaRecorder;
  stream: MediaStream;
  audioCtx: AudioContext;
  analyser: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
  chunks: BlobPart[];
  mime: string;
  cancelled: boolean;
};

function pickMimeType(allowedMimeTypes?: string[]): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const allowed = new Set(allowedMimeTypes?.length ? allowedMimeTypes : ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg"]);
  const candidates = [
    allowed.has("audio/webm") ? "audio/webm;codecs=opus" : null,
    allowed.has("audio/webm") ? "audio/webm" : null,
    allowed.has("audio/mp4") ? "audio/mp4" : null,
    allowed.has("audio/ogg") ? "audio/ogg" : null,
    allowed.has("audio/mpeg") ? "audio/mpeg" : null,
  ].filter((value): value is string => Boolean(value));
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

function canonicalMime(mime: string): string {
  if (mime.includes("mp4")) return "audio/mp4";
  if (mime.includes("ogg")) return "audio/ogg";
  if (mime.includes("mpeg")) return "audio/mpeg";
  return "audio/webm";
}

function voiceFileExtension(mime: string): string {
  if (mime === "audio/mp4") return "m4a";
  if (mime === "audio/ogg") return "ogg";
  if (mime === "audio/mpeg") return "mp3";
  return "webm";
}

export function CeleMeVoiceRecorder({
  disabled,
  maxDurationSeconds,
  maxBytes,
  allowedMimeTypes,
  onPreviewReady,
  onCleared,
}: {
  disabled?: boolean;
  maxDurationSeconds: number;
  maxBytes?: number;
  allowedMimeTypes?: string[];
  onPreviewReady: (file: File, durationSeconds: number) => void;
  onCleared: () => void;
}) {
  const { t } = useLocale();
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(() => Array.from({ length: 24 }, () => 4));
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const handleRef = useRef<RecorderHandle | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const holdStartedAtRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const startedThisGestureRef = useRef(false);
  const recordingRef = useRef(false);
  const previewUrlRef = useRef<string | null>(null);
  const elapsedMsRef = useRef(0);

  function startRecordingClock(handle: RecorderHandle) {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      elapsedMsRef.current += 100;
      const nextSeconds = Math.floor(elapsedMsRef.current / 1000);
      if (nextSeconds !== secondsRef.current) {
        secondsRef.current = nextSeconds;
        setSeconds(secondsRef.current);
      }
      handle.analyser.getByteFrequencyData(handle.data);
      setWaveform(
        Array.from({ length: 24 }, (_, i) => {
          const v = handle.data[i % handle.data.length] ?? 0;
          return Math.max(3, Math.round((v / 255) * 28));
        })
      );
      if (secondsRef.current >= maxDurationSeconds) {
        stopRecording();
      }
    }, 100);
  }

  function releaseMedia() {
    const handle = handleRef.current;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    handle?.stream.getTracks().forEach((track) => track.stop());
    if (handle?.audioCtx && handle.audioCtx.state !== "closed") {
      void handle.audioCtx.close();
    }
    handleRef.current = null;
    recordingRef.current = false;
    setRecording(false);
    setPaused(false);
  }

  function clearPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
    onCleared();
  }

  useEffect(() => {
    return () => {
      releaseMedia();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  async function startRecording() {
    if (disabled || recordingRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice(t("ecosystem.messages_voice_unsupported"));
      return;
    }
    const mime = pickMimeType(allowedMimeTypes);
    if (!mime) {
      setNotice(t("ecosystem.messages_voice_unsupported"));
      return;
    }
    let stream: MediaStream | null = null;
    try {
      clearPreview();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const recorderOptions: MediaRecorderOptions = { audioBitsPerSecond: 32_000 };
      if (MediaRecorder.isTypeSupported(mime)) recorderOptions.mimeType = mime;
      const recorder = new MediaRecorder(stream, recorderOptions);
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      const handle: RecorderHandle = {
        recorder,
        stream,
        audioCtx,
        analyser,
        data,
        chunks: [],
        mime: recorder.mimeType || mime,
        cancelled: false,
      };
      handleRef.current = handle;
      recorder.ondataavailable = (event) => {
        if (event.data.size) handle.chunks.push(event.data);
      };
      recorder.onstop = () => {
        const duration = secondsRef.current;
        const cancelled = handle.cancelled;
        releaseMedia();
        secondsRef.current = 0;
        elapsedMsRef.current = 0;
        setSeconds(0);
        if (cancelled) return;
        const blob = new Blob(handle.chunks, { type: canonicalMime(handle.mime) });
        if (blob.size < 200) {
          setNotice(t("ecosystem.messages_voice_too_short"));
          return;
        }
        if (typeof maxBytes === "number" && blob.size > maxBytes) {
          setNotice(t("ecosystem.messages_voice_too_large"));
          return;
        }
        const file = new File([blob], `voice-${Date.now()}.${voiceFileExtension(canonicalMime(handle.mime))}`, {
          type: canonicalMime(handle.mime),
        });
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        onPreviewReady(file, duration);
      };
      recorder.start(250);
      recordingRef.current = true;
      setRecording(true);
      setNotice(t("ecosystem.messages_voice_recording"));
      secondsRef.current = 0;
      elapsedMsRef.current = 0;
      setSeconds(0);
      startRecordingClock(handle);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      const denied =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" || error.name === "PermissionDeniedError");
      setNotice(t(denied ? "ecosystem.messages_voice_permission_denied" : "ecosystem.messages_voice_unsupported"));
      releaseMedia();
    }
  }

  function stopRecording() {
    const handle = handleRef.current;
    if (handle && handle.recorder.state !== "inactive") handle.recorder.stop();
  }

  function cancelRecording() {
    const handle = handleRef.current;
    if (handle) handle.cancelled = true;
    if (handle && handle.recorder.state !== "inactive") handle.recorder.stop();
    else releaseMedia();
    setNotice(t("ecosystem.messages_voice_cancelled"));
    clearPreview();
  }

  function pauseOrResume() {
    const handle = handleRef.current;
    if (!handle) return;
    if (handle.recorder.state === "recording" && typeof handle.recorder.pause === "function") {
      handle.recorder.pause();
      setPaused(true);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    } else if (handle.recorder.state === "paused" && typeof handle.recorder.resume === "function") {
      handle.recorder.resume();
      setPaused(false);
      startRecordingClock(handle);
    }
  }

  return (
    <div className="space-y-2">
      {recording ? (
        <div className="flex items-end gap-1 rounded-xl bg-red-50 px-3 py-2 dark:bg-red-950/30">
          <span className="mr-2 text-xs font-semibold text-red-700">
            {seconds}s / {maxDurationSeconds}s
          </span>
          {waveform.map((h, i) => (
            <span key={i} className="w-1 rounded-full bg-red-500/80" style={{ height: `${h}px` }} />
          ))}
        </div>
      ) : null}
      {previewUrl ? (
        <div className="space-y-2">
          <VoiceAttachmentPlayer src={previewUrl} outgoing />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => {
              clearPreview();
              setNotice(t("ecosystem.messages_voice_rerecord"));
            }}>
              {t("ecosystem.messages_voice_delete")}
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px]"
          disabled={disabled}
          aria-label={t("ecosystem.messages_voice_record")}
          onPointerDown={(event) => {
            holdStartedAtRef.current = Date.now();
            pointerStartXRef.current = event.clientX;
            startedThisGestureRef.current = !recordingRef.current;
            if (!recordingRef.current) void startRecording();
          }}
          onPointerMove={(event) => {
            const startX = pointerStartXRef.current;
            if (!recordingRef.current || startX == null) return;
            if (startX - event.clientX >= 72) {
              pointerStartXRef.current = null;
              holdStartedAtRef.current = null;
              suppressClickRef.current = true;
              startedThisGestureRef.current = false;
              cancelRecording();
            }
          }}
          onPointerUp={() => {
            const started = holdStartedAtRef.current;
            holdStartedAtRef.current = null;
            pointerStartXRef.current = null;
            if (started && Date.now() - started >= 400) {
              suppressClickRef.current = true;
              startedThisGestureRef.current = false;
              stopRecording();
            }
          }}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              startedThisGestureRef.current = false;
              return;
            }
            if (startedThisGestureRef.current) {
              startedThisGestureRef.current = false;
              return;
            }
            if (recordingRef.current) stopRecording();
            else void startRecording();
          }}
        >
          {recording ? <Square className="h-4 w-4 text-red-600" /> : <Mic className="h-4 w-4" />}
          {recording ? t("ecosystem.messages_voice_stop") : t("ecosystem.messages_voice_record")}
        </Button>
        {recording && typeof MediaRecorder !== "undefined" && "pause" in MediaRecorder.prototype ? (
          <Button type="button" variant="outline" className="min-h-[44px]" onClick={pauseOrResume}>
            {paused ? t("ecosystem.messages_voice_resume") : t("ecosystem.messages_voice_pause_record")}
          </Button>
        ) : null}
        {recording ? (
          <Button type="button" variant="outline" className="min-h-[44px]" onClick={cancelRecording}>
            {t("ecosystem.messages_voice_cancel")}
          </Button>
        ) : null}
      </div>
      {recording ? (
        <p className="text-xs text-slate-600 dark:text-slate-300">{t("ecosystem.messages_voice_slide_cancel")}</p>
      ) : null}
      {notice ? <p className="text-xs text-slate-600 dark:text-slate-300">{notice}</p> : null}
    </div>
  );
}
