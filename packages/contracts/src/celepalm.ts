/** CelePalm contracts — capability honesty; no fabricated confidence. */

export type CelePalmCameraState =
  | "INITIALIZING"
  | "PERMISSION_REQUIRED"
  | "PERMISSION_DENIED"
  | "CAMERA_UNAVAILABLE"
  | "SEARCHING_FOR_HAND"
  | "HAND_DETECTED"
  | "ADJUST_POSITION"
  | "INSUFFICIENT_LIGHT"
  | "CAPTURE_QUALITY_LOW"
  | "READY_FOR_CAPTURE"
  | "PROCESSING"
  | "VERIFICATION_REQUIRED"
  | "VERIFIED"
  | "NOT_VERIFIED"
  | "SESSION_EXPIRED"
  | "UNSUPPORTED_DEVICE"
  | "CANCELLED";

export type CelePalmHandSide = "LEFT" | "RIGHT" | "UNKNOWN";

export interface CelePalmConsentRecord {
  policyVersion: string;
  purpose: "CELEYOU_PUBLIC_PROFILE_SHARE";
  acceptedAtIso: string;
  /** Must never store raw biometrics here */
  biometricMaterialPresent: false;
}

export interface CelePalmShareSessionContract {
  sessionId: string;
  expiresAtIso: string;
  ownerUserId: string;
  /** Verification only against this authorized context — never open-world search */
  mode: "SESSION_BOUND_VERIFICATION";
  status: "PENDING" | "EXPIRED" | "REVOKED" | "COMPLETED" | "FAILED";
}

/** Hand landmark guidance is unverified until MediaPipe (or equivalent) is evaluated on AWS. */
export const CELEPALM_HAND_LANDMARK_STATUS = "unverified" as const;

export const CELEPALM_BIOMETRIC_MATCH_STATUS = "unavailable" as const;

export const CELEPALM_SHARE_DECISION_STATES = [
  "VERIFIED_MATCH",
  "INSUFFICIENT_QUALITY",
  "UNCERTAIN_MATCH",
  "NO_VERIFIED_MATCH",
  "CONFLICTING_FEATURES",
  "PRESENTATION_ATTACK_SUSPECTED",
  "SHARING_DISABLED",
  "SESSION_EXPIRED",
  "UNSUPPORTED_DEVICE",
  "SERVICE_UNAVAILABLE",
] as const;

export const CELEPALM_IDENTITY_METHODS = [
  "TAP",
  "SCAN",
  "SHARE",
  "SEARCH",
  "PALM",
] as const;
