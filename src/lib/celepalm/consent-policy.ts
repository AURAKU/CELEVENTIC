/** Draft notice shown on the CelePalm enrollment screen. Not a biometric template. */
export const CELEPALM_CONSENT_POLICY_VERSION = "celepalm-consent-2026-12-07-draft";

/** Fields a signed-in CelePalm consent row is allowed to keep. */
export const CELEPALM_STORED_CONSENT_FIELDS = [
  "id",
  "userId",
  "policyVersion",
  "acceptedAt",
  "withdrawnAt",
] as const;

/**
 * Names that must never be persisted. Listed so writers can reject them.
 * The stored row is an allow-list, so these values are dropped even if present.
 */
export const CELEPALM_FORBIDDEN_STORED_FIELDS = [
  "palmImage",
  "image",
  "template",
  "embedding",
  "cameraFrame",
  "frame",
  "biometric",
  "verified",
  "photo",
  "pixels",
] as const;
