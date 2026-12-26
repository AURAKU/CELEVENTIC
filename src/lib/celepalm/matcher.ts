/**
 * Palm recognition boundary. Hardware matchers plug in here.
 * Camera visible-palm descriptors may enable convenience matching only (never payments).
 */
import { isCelePalmCameraCredentialStorageEnabled } from "@/lib/celepalm/camera-credentials";

export type CelePalmMatchRequest = {
  subjectId: string;
};

export type CelePalmMatchResult =
  | { matched: false; reason: string }
  | { matched: true; reason: "DESCRIPTOR_MATCH"; assurance: string; authorizesPayments: false };

export type CelePalmMatcher = {
  id: "unconfigured" | "camera-visible-palm-low";
  recognizes: boolean;
  authorizesPayments: false;
  match(request: CelePalmMatchRequest): Promise<CelePalmMatchResult>;
};

const unconfigured: CelePalmMatcher = {
  id: "unconfigured",
  recognizes: false,
  authorizesPayments: false,
  async match() {
    return { matched: false, reason: "MATCHER_NOT_CONFIGURED" };
  },
};

const cameraLow: CelePalmMatcher = {
  id: "camera-visible-palm-low",
  recognizes: true,
  authorizesPayments: false,
  async match(request) {
    if (!request.subjectId || request.subjectId === "guest-session") {
      return { matched: false, reason: "IDENTIFICATION_GATED" };
    }
    return { matched: false, reason: "PROBE_DESCRIPTOR_REQUIRED" };
  },
};

export function getCelePalmMatcher(): CelePalmMatcher {
  if (isCelePalmCameraCredentialStorageEnabled()) return cameraLow;
  return unconfigured;
}