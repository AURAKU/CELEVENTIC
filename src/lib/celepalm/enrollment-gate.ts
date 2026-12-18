/**
 * CelePalm enrollment ownership and step-up.
 * Third-party enrollment is refused. Enrollment still cannot write a template
 * while the matcher is unconfigured.
 */

import { getCelePalmMatcher } from "@/lib/celepalm/matcher";

export type CelePalmEnrollmentGateResult = {
  allowedToAttempt: boolean;
  enrollmentCompleted: false;
  templateWritten: false;
  matched: false;
  reason: string;
};

export function evaluateCelePalmEnrollmentGate(input: {
  signedInUserId: string | null;
  requestedUserId?: string | null;
  consentActive: boolean;
  stepUpSatisfied: boolean;
  matcherRecognizes?: boolean;
}): CelePalmEnrollmentGateResult {
  const closed = (reason: string, allowedToAttempt = false): CelePalmEnrollmentGateResult => ({
    allowedToAttempt,
    enrollmentCompleted: false,
    templateWritten: false,
    matched: false,
    reason,
  });

  if (!input.signedInUserId) return closed("SIGN_IN_REQUIRED");
  if (input.requestedUserId && input.requestedUserId !== input.signedInUserId) {
    return closed("THIRD_PARTY_ENROLLMENT_REFUSED");
  }
  if (!input.consentActive) return closed("CONSENT_REQUIRED");
  if (!input.stepUpSatisfied) return closed("STEP_UP_REQUIRED");
  const recognizes = input.matcherRecognizes ?? getCelePalmMatcher().recognizes;
  if (!recognizes) return closed("MATCHER_NOT_CONFIGURED", true);
  return closed("APPROVED_SDK_REQUIRED", true);
}
