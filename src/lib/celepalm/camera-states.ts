import type { CelePalmCameraState } from "../../../packages/contracts/src/celepalm";

export const CELEPALM_STATE_COPY: Record<CelePalmCameraState, string> = {
  INITIALIZING: "Preparing camera…",
  PERMISSION_REQUIRED: "Allow camera access to continue.",
  PERMISSION_DENIED: "Camera permission denied. You can still use QR, NFC, or a profile link.",
  CAMERA_UNAVAILABLE: "No camera is available on this device.",
  SEARCHING_FOR_HAND: "Show one palm inside the outline.",
  HAND_DETECTED: "Hand detected — hold steady.",
  ADJUST_POSITION: "Move closer or center your palm.",
  INSUFFICIENT_LIGHT: "Find better lighting.",
  CAPTURE_QUALITY_LOW: "Image too blurry — hold still.",
  READY_FOR_CAPTURE: "Ready when you are.",
  PROCESSING: "Processing capture (no identity claim)…",
  VERIFICATION_REQUIRED: "Verification required for this session.",
  VERIFIED: "Preview quality check finished. Identity was not verified.",
  NOT_VERIFIED: "Could not verify. No profile disclosed.",
  SESSION_EXPIRED: "This sharing session expired.",
  UNSUPPORTED_DEVICE: "This device cannot run CelePalm camera preview.",
  CANCELLED: "Cancelled.",
};

/** Honest: landmark-based hand detection is not enabled without approved ML deps. */
export function celepalmHandGuidanceCapability(): "unsupported" | "unverified" {
  return "unsupported";
}
