"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CelePalmCameraState } from "../../../packages/contracts/src/celepalm";
import { celepalmHandGuidanceCapability } from "@/lib/celepalm/camera-states";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCameraStateCopy, celepalmCopy } from "@/lib/celepalm/copy";

/**
 * PALM-1 foundation: MediaDevices camera + guided outline.
 * Does NOT perform biometric matching or claim hand landmarks until BioCore research is approved.
 */
export function CelePalmCameraPreview({
  onCancel,
}: {
  onCancel?: () => void;
}) {
  const { locale } = useLocale();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CelePalmCameraState>("INITIALIZING");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [reducedMotion, setReducedMotion] = useState(false);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async () => {
    setState("INITIALIZING");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("UNSUPPORTED_DEVICE");
      return;
    }
    try {
      stopTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      // Honest capability: no MediaPipe installed — remain in searching guidance only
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
  }, [facingMode, stopTracks]);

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

  function cancel() {
    stopTracks();
    setState("CANCELLED");
    onCancel?.();
  }

  function simulateQualityCheck() {
    // Does not claim biometric verification — quality placeholder only
    setState("PROCESSING");
    window.setTimeout(() => {
      setState("NOT_VERIFIED");
    }, reducedMotion ? 0 : 600);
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
        <div className="h-56 w-40 rounded-[40%] border-2 border-teal-300/80 shadow-[0_0_40px_rgba(45,212,191,0.35)]" />
      </div>
      <div className="relative z-10 mt-auto space-y-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 pb-6">
        <p className="text-center text-sm font-medium" role="status">
          {celepalmCameraStateCopy(state, locale)}
        </p>
        <p className="text-center text-[11px] text-white/70">{celepalmCopy("cameraHonest", locale)}</p>
        <div className="flex flex-col gap-2">
          {state === "PERMISSION_REQUIRED" || state === "PERMISSION_DENIED" || state === "CAMERA_UNAVAILABLE" ? (
            <Button className="min-h-[44px] w-full" onClick={() => void startCamera()}>
              {state === "PERMISSION_DENIED"
                ? celepalmCopy("cameraRetry", locale)
                : celepalmCopy("cameraEnable", locale)}
            </Button>
          ) : null}
          {state === "SEARCHING_FOR_HAND" || state === "HAND_DETECTED" || state === "READY_FOR_CAPTURE" ? (
            <Button className="min-h-[44px] w-full" variant="secondary" onClick={simulateQualityCheck}>
              {celepalmCopy("cameraQuality", locale)}
            </Button>
          ) : null}
          <Button
            className="min-h-[44px] w-full"
            variant="outline"
            onClick={() => setFacingMode((f) => (f === "user" ? "environment" : "user"))}
          >
            {celepalmCopy("cameraSwitch", locale, { facing: facingMode })}
          </Button>
          <Button className="min-h-[44px] w-full" variant="ghost" onClick={cancel}>
            {celepalmCopy("cameraCancel", locale)}
          </Button>
        </div>
      </div>
    </div>
  );
}
