"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { CelePalmCameraState } from "../../../packages/contracts/src/celepalm";
import { celepalmHandGuidanceCapability } from "@/lib/celepalm/camera-states";
import {
  celePalmCameraConstraints,
  preferredCelePalmFacingMode,
  readBrowserCelePalmCameraCapability,
} from "@/lib/celepalm/camera-capability";
import { assessCelePalmCaptureQuality, sampleVideoFrame, type CelePalmFrameSample } from "@/lib/celepalm/camera-quality";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCameraStateCopy, celepalmCopy } from "@/lib/celepalm/copy";

const MAX_QUALITY_RETRIES = 4;

/**
 * Cross-platform CelePalm camera preview.
 * MediaDevices capture and quality heuristics only.
 * Does not perform biometric matching or treat landmarks as identity.
 */
export function CelePalmCameraPreview({
  onCancel,
  onQualityReady,
  recognizePath = "/api/v2/celepalm/recognize",
  extraRecognizeBody,
}: {
  onCancel?: () => void;
  onQualityReady?: () => void;
  recognizePath?: string;
  extraRecognizeBody?: Record<string, unknown>;
}) {
  const { locale } = useLocale();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previousFrame = useRef<CelePalmFrameSample | null>(null);
  const [state, setState] = useState<CelePalmCameraState>("INITIALIZING");
  const [facingMode, setFacingMode] = useState<"user" | "environment">(preferredCelePalmFacingMode());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [retries, setRetries] = useState(0);
  const [honestMessage, setHonestMessage] = useState<string | null>(null);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    previousFrame.current = null;
  }, []);

  const startCamera = useCallback(async (nextFacing?: "user" | "environment") => {
    const facing = nextFacing ?? facingMode;
    setState("INITIALIZING");
    const capability = readBrowserCelePalmCameraCapability();
    if (!capability.supported) {
      setState(capability.reason === "INSECURE_CONTEXT" ? "UNSUPPORTED_DEVICE" : "CAMERA_UNAVAILABLE");
      setHonestMessage(
        capability.reason === "INSECURE_CONTEXT"
          ? celepalmCopy("httpsRequired", locale)
          : celepalmCopy("stateCameraUnavailable", locale)
      );
      return;
    }
    try {
      stopTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: celePalmCameraConstraints(facing),
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.playsInline = true;
        videoRef.current.setAttribute("playsinline", "true");
        await videoRef.current.play().catch(() => undefined);
      }
      if (celepalmHandGuidanceCapability() === "unsupported") {
        setState("SEARCHING_FOR_HAND");
      }
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setState("PERMISSION_DENIED");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setState("CAMERA_UNAVAILABLE");
      } else {
        setState("CAMERA_UNAVAILABLE");
      }
    }
  }, [facingMode, locale, stopTracks]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    setState("PERMISSION_REQUIRED");
    return () => {
      stopTracks();
      setState("CANCELLED");
    };
  }, [stopTracks]);

  useEffect(() => {
    if (state !== "SEARCHING_FOR_HAND" && state !== "ADJUST_POSITION" && state !== "INSUFFICIENT_LIGHT" && state !== "CAPTURE_QUALITY_LOW" && state !== "READY_FOR_CAPTURE") {
      return;
    }
    let cancelled = false;
    const tick = () => {
      if (cancelled || !videoRef.current) return;
      if (!canvasRef.current) canvasRef.current = document.createElement("canvas");
      const frame = sampleVideoFrame(videoRef.current, canvasRef.current);
      if (!frame) return;
      const quality = assessCelePalmCaptureQuality({ frame, previousFrame: previousFrame.current });
      previousFrame.current = frame;
      setState(quality.guidanceState === "READY_FOR_CAPTURE" ? "READY_FOR_CAPTURE" : quality.guidanceState);
    };
    const id = window.setInterval(tick, reducedMotion ? 1200 : 450);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [reducedMotion, state]);

  function cancel() {
    stopTracks();
    setState("CANCELLED");
    onCancel?.();
  }

  async function runQualityAndRecognize() {
    if (retries >= MAX_QUALITY_RETRIES) {
      setHonestMessage(celepalmCopy("retryLimit", locale));
      setState("NOT_VERIFIED");
      return;
    }
    setRetries((n) => n + 1);
    setState("PROCESSING");
    onQualityReady?.();
    try {
      const res = await fetch(recognizePath, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ captureAttempted: true, ...(extraRecognizeBody ?? {}) }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: {
          matched?: boolean;
          reason?: string;
          redirectUrl?: string | null;
          publicUrl?: string | null;
          decision?: string;
        };
      };
      if (json.data?.matched && json.data.redirectUrl) {
        window.location.assign(json.data.redirectUrl);
        return;
      }
      if (json.data?.decision === "VERIFIED_MATCH" && json.data.publicUrl) {
        window.location.assign(json.data.publicUrl);
        return;
      }
      setHonestMessage(
        json.data?.decision === "SERVICE_UNAVAILABLE" ||
          json.data?.reason === "MATCHER_NOT_CONFIGURED" ||
          json.data?.reason === "IDENTIFICATION_GATED"
          ? celepalmCopy("matcherOff", locale)
          : celepalmCopy("stateNotVerified", locale)
      );
      setState("NOT_VERIFIED");
    } catch {
      setHonestMessage(celepalmCopy("scanFailed", locale));
      setState("NOT_VERIFIED");
    }
  }

  return (
    <div className="relative mx-auto flex min-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-black text-white">
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        playsInline
        muted
        autoPlay
        aria-label="CelePalm camera preview"
      />
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
          reducedMotion ? "" : "animate-pulse"
        }`}
        aria-hidden
      >
        <div className="h-64 w-44 rounded-[46%] border-[1.5px] border-[#7EE0D6] shadow-[0_0_48px_rgba(126,224,214,0.35)]" />
      </div>
      <div className="relative z-10 mt-auto space-y-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 pb-6">
        <p className="text-center text-sm font-medium" role="status">
          {celepalmCameraStateCopy(state, locale)}
        </p>
        <p className="text-center text-[11px] text-white/70">{celepalmCopy("cameraHonest", locale)}</p>
        <p className="text-center text-[11px] text-white/60">{celepalmCopy("rgbNotVein", locale)}</p>
        <p className="text-center text-[11px] text-white/60">{celepalmCopy("defaultCameraApps", locale)}</p>
        {honestMessage ? (
          <p className="rounded-xl bg-amber-500/20 px-3 py-2 text-center text-xs text-amber-50" role="status">
            {honestMessage}
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          {state === "PERMISSION_REQUIRED" ||
          state === "PERMISSION_DENIED" ||
          state === "CAMERA_UNAVAILABLE" ||
          state === "UNSUPPORTED_DEVICE" ? (
            <Button className="min-h-[44px] w-full" onClick={() => void startCamera()}>
              {state === "PERMISSION_DENIED"
                ? celepalmCopy("cameraRetry", locale)
                : celepalmCopy("cameraEnable", locale)}
            </Button>
          ) : null}
          {state === "SEARCHING_FOR_HAND" ||
          state === "HAND_DETECTED" ||
          state === "READY_FOR_CAPTURE" ||
          state === "ADJUST_POSITION" ||
          state === "INSUFFICIENT_LIGHT" ||
          state === "CAPTURE_QUALITY_LOW" ? (
            <Button className="min-h-[44px] w-full" variant="secondary" onClick={() => void runQualityAndRecognize()}>
              {celepalmCopy("cameraQuality", locale)}
            </Button>
          ) : null}
          {state === "NOT_VERIFIED" && retries < MAX_QUALITY_RETRIES ? (
            <Button className="min-h-[44px] w-full" variant="secondary" onClick={() => void startCamera()}>
              {celepalmCopy("cameraRetry", locale)}
            </Button>
          ) : null}
          <Button
            className="min-h-[44px] w-full"
            variant="outline"
            onClick={() => {
              const next = facingMode === "user" ? "environment" : "user";
              setFacingMode(next);
              void startCamera(next);
            }}
          >
            {celepalmCopy("cameraSwitch", locale, { facing: facingMode })}
          </Button>
          <Button className="min-h-[44px] w-full" variant="ghost" onClick={cancel}>
            {celepalmCopy("cameraCancel", locale)}
          </Button>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            <Link href="/dashboard/scan" className="font-semibold text-teal-300">
              {celepalmCopy("researchQrScan", locale)}
            </Link>
            <Link href="/palm" className="text-white/70">
              {celepalmCopy("guestScanner", locale)}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
