"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCopy } from "@/lib/celepalm/copy";
import {
  assessCelePalmCaptureQuality,
  sampleVideoFrame,
  type CelePalmFrameSample,
} from "@/lib/celepalm/camera-quality";
import {
  celePalmCameraConstraints,
  preferredCelePalmFacingMode,
  readBrowserCelePalmCameraCapability,
} from "@/lib/celepalm/camera-capability";
import { buildVisiblePalmDescriptor, type VisiblePalmDescriptor } from "@/lib/celepalm/camera-descriptor";
import type { CelePalmCameraState } from "../../../packages/contracts/src/celepalm";
import { celepalmCameraStateCopy } from "@/lib/celepalm/copy";
import { cn } from "@/lib/utils";

const SAMPLES_REQUIRED = 2;

type WizardStep = "intro" | "capture" | "submit" | "done";

export function CelePalmEnrollmentWizard({
  palmSide,
  stepUpPassword,
  replaceExisting = false,
  onDone,
  onCancel,
}: {
  palmSide: "LEFT" | "RIGHT";
  stepUpPassword: string;
  replaceExisting?: boolean;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const { locale } = useLocale();
  const [step, setStep] = useState<WizardStep>("intro");
  const [state, setState] = useState<CelePalmCameraState>("PERMISSION_REQUIRED");
  const [samples, setSamples] = useState<VisiblePalmDescriptor[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previousFrame = useRef<CelePalmFrameSample | null>(null);
  const autoCaptured = useRef(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">(preferredCelePalmFacingMode());

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    previousFrame.current = null;
    autoCaptured.current = false;
  }, []);

  const startCamera = useCallback(async () => {
    setState("INITIALIZING");
    const capability = readBrowserCelePalmCameraCapability();
    if (!capability.supported) {
      setState(capability.reason === "INSECURE_CONTEXT" ? "UNSUPPORTED_DEVICE" : "CAMERA_UNAVAILABLE");
      return;
    }
    try {
      stopTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: celePalmCameraConstraints(facingMode),
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.playsInline = true;
        await videoRef.current.play().catch(() => undefined);
      }
      setState("SEARCHING_FOR_HAND");
      setStep("capture");
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setState(name === "NotAllowedError" ? "PERMISSION_DENIED" : "CAMERA_UNAVAILABLE");
    }
  }, [facingMode, stopTracks]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    return () => stopTracks();
  }, [stopTracks]);

  const captureSample = useCallback(() => {
    if (!videoRef.current) return;
    if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
    const frame = sampleVideoFrame(videoRef.current, canvasRef.current, 200);
    if (!frame) return;
    const quality = assessCelePalmCaptureQuality({ frame, previousFrame: previousFrame.current });
    previousFrame.current = frame;
    if (quality.guidanceState !== "READY_FOR_CAPTURE") {
      setState(quality.guidanceState);
      return;
    }
    const descriptor = buildVisiblePalmDescriptor({ frame, palmSide });
    setSamples((prev) => {
      const next = [...prev, descriptor];
      if (next.length >= SAMPLES_REQUIRED) {
        setState("PROCESSING");
        setStep("submit");
        stopTracks();
      } else {
        setState("SEARCHING_FOR_HAND");
        autoCaptured.current = false;
      }
      return next;
    });
  }, [palmSide, stopTracks]);

  useEffect(() => {
    if (step !== "capture" || samples.length >= SAMPLES_REQUIRED) return;
    const tickStates: CelePalmCameraState[] = [
      "SEARCHING_FOR_HAND",
      "ADJUST_POSITION",
      "INSUFFICIENT_LIGHT",
      "CAPTURE_QUALITY_LOW",
      "READY_FOR_CAPTURE",
    ];
    if (!tickStates.includes(state)) return;
    let cancelled = false;
    const tick = () => {
      if (cancelled || !videoRef.current) return;
      if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
      const frame = sampleVideoFrame(videoRef.current, canvasRef.current);
      if (!frame) return;
      const quality = assessCelePalmCaptureQuality({ frame, previousFrame: previousFrame.current });
      previousFrame.current = frame;
      const nextState =
        quality.guidanceState === "READY_FOR_CAPTURE" ? "READY_FOR_CAPTURE" : quality.guidanceState;
      setState(nextState);
      if (nextState === "READY_FOR_CAPTURE" && !autoCaptured.current) {
        autoCaptured.current = true;
        window.setTimeout(() => captureSample(), reducedMotion ? 800 : 400);
      }
    };
    const id = window.setInterval(tick, reducedMotion ? 1200 : 500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [captureSample, reducedMotion, samples.length, state, step]);

  async function submitEnrollment() {
    if (!stepUpPassword.trim()) {
      setError(celepalmCopy("stepUpHint", locale));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v2/celepalm/camera-enroll", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          palmSide,
          password: stepUpPassword,
          samples,
          replace: replaceExisting,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        data?: { honestNote?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error ?? celepalmCopy("scanFailed", locale));
        setStep("capture");
        return;
      }
      setStep("done");
      onDone(json.data?.honestNote ?? celepalmCopy("cameraEnrollSuccess", locale));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-3xl border border-teal-200/80 bg-white p-4 dark:border-teal-900 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="bg-[#0F766E] text-white hover:bg-[#0F766E]">
          {palmSide === "LEFT" ? celepalmCopy("enrollLeft", locale) : celepalmCopy("enrollRight", locale)}
        </Badge>
        <Badge variant="outline">{celepalmCopy("statusEnrolledCameraLow", locale)}</Badge>
      </div>
      {step === "intro" ? (
        <motionBlock reduced={reducedMotion}>
          <h3 className="text-base font-semibold">{celepalmCopy("wizardIntroTitle", locale)}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">{celepalmCopy("wizardIntroBody", locale)}</p>
          <p className="text-xs text-slate-500">{celepalmCopy("enrollImmersiveHint", locale)}</p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => void startCamera()}>
              {celepalmCopy("wizardStartCapture", locale)}
            </Button>
            <Button className="min-h-11" variant="outline" onClick={onCancel}>
              {celepalmCopy("cameraCancel", locale)}
            </Button>
          </div>
        </motionBlock>
      ) : null}

      {step === "capture" || step === "submit" ? (
        <motionBlock reduced={reducedMotion}>
          <p className="text-xs font-medium text-slate-600">
            {celepalmCopy("wizardSampleProgress", locale, {
              current: String(Math.min(samples.length + 1, SAMPLES_REQUIRED)),
              total: String(SAMPLES_REQUIRED),
            })}
          </p>
          <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-3xl bg-black">
            <video
              ref={videoRef}
              className="h-full w-full object-cover"
              playsInline
              muted
              autoPlay
              aria-label="CelePalm enrollment camera"
            />
            <div
              className={cn(
                "pointer-events-none absolute inset-0 flex items-center justify-center",
                reducedMotion ? "" : "animate-pulse"
              )}
              aria-hidden
            >
              <div className="h-48 w-36 rounded-[40%] border-2 border-teal-300/80 shadow-[0_0_40px_rgba(45,212,191,0.35)]" />
            </div>
            <p
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3 text-center text-xs text-white"
              role="status"
            >
              {step === "submit"
                ? celepalmCopy("wizardStepComplete", locale)
                : state === "READY_FOR_CAPTURE"
                  ? celepalmCopy("wizardAutoCaptureSoon", locale)
                  : celepalmCameraStateCopy(state, locale)}
            </p>
          </div>
          {step === "submit" ? (
            <Button className="min-h-11 w-full" disabled={busy} onClick={() => void submitEnrollment()}>
              {celepalmCopy("wizardSubmitEnroll", locale)}
            </Button>
          ) : (
            <Button className="min-h-11 w-full" variant="secondary" onClick={captureSample}>
              {celepalmCopy("cameraQuality", locale)}
            </Button>
          )}
        </motionBlock>
      ) : null}

      {step === "done" ? (
        <p className="text-sm text-emerald-800 dark:text-emerald-200" role="status">
          {celepalmCopy("cameraEnrollSuccess", locale)}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function motionBlock({
  children,
  reduced,
}: {
  children: ReactNode;
  reduced: boolean;
}) {
  return (
    <div className={cn("space-y-3", reduced ? "" : "transition-opacity duration-300")}>{children}</div>
  );
}