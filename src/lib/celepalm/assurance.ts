/**
 * CelePalm assurance labels — honest capability disclosure.
 * Payment-grade requires validated hardware/SDK; camera descriptors are not.
 */

export const CELEPALM_ASSURANCE_LEVELS = {
  /** No biometric material stored; matcher unconfigured. */
  NONE: "NONE",
  /**
   * Quality-gated visible-palm feature vector from an RGB camera.
   * Convenience / step-up hint only — not palm-vein, not payment authority.
   */
  VISIBLE_PALM_LOW: "VISIBLE_PALM_LOW",
  /** Reserved for future validated palm-print or palm-vein hardware adapters. */
  HARDWARE_VALIDATED: "HARDWARE_VALIDATED",
} as const;

export type CelePalmAssuranceLevel =
  (typeof CELEPALM_ASSURANCE_LEVELS)[keyof typeof CELEPALM_ASSURANCE_LEVELS];

export function assuranceAuthorizesPayments(level: CelePalmAssuranceLevel): boolean {
  return level === CELEPALM_ASSURANCE_LEVELS.HARDWARE_VALIDATED;
}