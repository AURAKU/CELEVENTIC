/**
 * CelePalm Share decision engine.
 * Session-bound 1:1 verification only. Never open-world search.
 * Never returns a profile unless every mandatory condition passes.
 * RGB cameras are not palm-vein or payment-grade hardware.
 */

export const CELEPALM_SHARE_DECISIONS = [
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

export type CelePalmShareDecision = (typeof CELEPALM_SHARE_DECISIONS)[number];

export type CelePalmShareHandSide = "LEFT" | "RIGHT" | "UNKNOWN";

export type CelePalmShareSessionStatus = "PENDING" | "EXPIRED" | "REVOKED" | "COMPLETED" | "FAILED";

export type CelePalmShareQuality = {
  lightingOk: boolean;
  sharpnessOk: boolean;
  motionLow: boolean;
  framingOk: boolean;
};

export type CelePalmShareMatcherSnapshot = {
  recognizes: boolean;
  authorizesPayments: false;
  matched: false;
  reason: "MATCHER_NOT_CONFIGURED" | "DESCRIPTOR_MISMATCH" | "NO_ENROLLED_CREDENTIAL" | string;
};

export type CelePalmShareDecisionInput = {
  now: Date;
  session: {
    status: CelePalmShareSessionStatus;
    expiresAt: Date;
    sharingEnabled: boolean;
    consentActive: boolean;
    ownerSuspended: boolean;
    profilePublished: boolean;
  };
  captureAttempted: boolean;
  deviceSupported: boolean;
  quality: CelePalmShareQuality | null;
  claimedHand: CelePalmShareHandSide;
  enrolledHand: CelePalmShareHandSide | null;
  presentationAttackSuspected: boolean;
  matcher: CelePalmShareMatcherSnapshot;
};

export type CelePalmShareDecisionResult = {
  decision: CelePalmShareDecision;
  publicUrl: null;
  authorizesPayments: false;
  authorizesAuth: false;
  authorizesAdmission: false;
  templatesExposed: false;
  reason: string;
};

function closed(decision: CelePalmShareDecision, reason: string): CelePalmShareDecisionResult {
  return {
    decision,
    publicUrl: null,
    authorizesPayments: false,
    authorizesAuth: false,
    authorizesAdmission: false,
    templatesExposed: false,
    reason,
  };
}

export function qualityAcceptable(quality: CelePalmShareQuality | null): boolean {
  if (!quality) return false;
  return quality.lightingOk && quality.sharpnessOk && quality.motionLow && quality.framingOk;
}

/**
 * Ordered fail-closed evaluation. A future matcher still cannot skip session,
 * consent, quality, or presentation-attack gates.
 */
export function evaluateCelePalmShareAttempt(
  input: CelePalmShareDecisionInput
): CelePalmShareDecisionResult {
  if (input.matcher.authorizesPayments) {
    return closed("SERVICE_UNAVAILABLE", "PAYMENT_AUTHORITY_REFUSED");
  }
  if (!input.deviceSupported) {
    return closed("UNSUPPORTED_DEVICE", "UNSUPPORTED_DEVICE");
  }
  if (input.session.status === "REVOKED" || !input.session.sharingEnabled || !input.session.consentActive) {
    return closed("SHARING_DISABLED", "SHARING_DISABLED");
  }
  if (input.session.ownerSuspended) {
    return closed("SHARING_DISABLED", "CHANNEL_SUSPENDED");
  }
  if (!input.session.profilePublished) {
    return closed("SHARING_DISABLED", "PROFILE_UNPUBLISHED");
  }
  if (input.session.status === "EXPIRED" || input.now.getTime() >= input.session.expiresAt.getTime()) {
    return closed("SESSION_EXPIRED", "SESSION_EXPIRED");
  }
  if (input.session.status !== "PENDING") {
    return closed("SESSION_EXPIRED", `SESSION_${input.session.status}`);
  }
  if (!input.captureAttempted) {
    return closed("INSUFFICIENT_QUALITY", "CAPTURE_REQUIRED");
  }
  if (!qualityAcceptable(input.quality)) {
    return closed("INSUFFICIENT_QUALITY", "INSUFFICIENT_QUALITY");
  }
  if (input.presentationAttackSuspected) {
    return closed("PRESENTATION_ATTACK_SUSPECTED", "PRESENTATION_ATTACK_SUSPECTED");
  }
  if (
    input.enrolledHand &&
    input.claimedHand !== "UNKNOWN" &&
    input.claimedHand !== input.enrolledHand
  ) {
    return closed("CONFLICTING_FEATURES", "HAND_SIDE_MISMATCH");
  }
  if (!input.matcher.recognizes) {
    return closed("SERVICE_UNAVAILABLE", "MATCHER_NOT_CONFIGURED");
  }
  if (!input.matcher.matched) {
    if (input.matcher.reason === "UNCERTAIN_MATCH") {
      return closed("UNCERTAIN_MATCH", "UNCERTAIN_MATCH");
    }
    return closed("NO_VERIFIED_MATCH", input.matcher.reason);
  }

  // Unreachable while matcher.recognizes is false. Kept so a future provider
  // still cannot skip gates or invent a closest-profile fallback.
  return closed("SERVICE_UNAVAILABLE", "MATCHER_NOT_CONFIGURED");
}

export function celePalmShareNeverReturnsClosestProfile(): true {
  return true;
}
