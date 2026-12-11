import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../packages/contracts/src/celepalm";

export const CELEPALM_CONSENT_ABSENT_REASON = "Consent is absent.";
export const CELEPALM_MATCHING_GATED_REASON = "Biometric matching is gated.";

/**
 * Synthetic hardware result. Matching stays unavailable.
 * This object never carries a palm image, template, embedding, or camera frame.
 */
export type CelePalmSyntheticRefusal = {
  status: "refused";
  availability: typeof CELEPALM_BIOMETRIC_MATCH_STATUS;
  reason: string;
  hardware: "synthetic";
  templateWritten: false;
  cameraInvoked: false;
  verified: false;
};

function refusal(reason: string): CelePalmSyntheticRefusal {
  return {
    status: "refused",
    availability: CELEPALM_BIOMETRIC_MATCH_STATUS,
    reason,
    hardware: "synthetic",
    templateWritten: false,
    cameraInvoked: false,
    verified: false,
  };
}

/**
 * Consent absent refuses the attempt. Consent present still refuses:
 * biometric matching is gated, so nothing is captured or verified.
 */
export function attemptSyntheticCapture(input: { activeConsent: boolean }): CelePalmSyntheticRefusal {
  if (!input.activeConsent) return refusal(CELEPALM_CONSENT_ABSENT_REASON);
  return refusal(CELEPALM_MATCHING_GATED_REASON);
}

export function biometricMaterialRefusal(): CelePalmSyntheticRefusal {
  return refusal("Biometric material is not accepted and was not stored.");
}

/** Enrollment buttons always tell the user that a palm was not stored. */
export function honestEnrollmentStatus(side: "LEFT" | "RIGHT", reason: string): string {
  return `${side} enrollment refused: ${reason} Real enrollment did not happen. No palm was stored.`;
}
