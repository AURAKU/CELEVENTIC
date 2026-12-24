/**
 * Isolated smartphone palm research harness.
 * Hand-landmark or framing guidance is not biometric identity verification
 * and must never authorize a payment.
 */

import {
  CELEPALM_SIMULATOR_PRODUCTION_REFUSAL,
  isCelePalmSimulatorAllowed,
} from "@/lib/celepalm/simulator-guard";

export type PalmResearchObservation = {
  purpose: "ux-research";
  identityVerified: false;
  paymentAuthorized: false;
  guidance: string;
};

export function assessPalmResearchFrame(input: {
  handDetected: boolean;
  lightingOk: boolean;
  motionLow: boolean;
  env?: { NODE_ENV?: string; CELEPALM_SIMULATOR?: string };
}): PalmResearchObservation {
  if (!isCelePalmSimulatorAllowed(input.env ?? process.env)) {
    return {
      purpose: "ux-research",
      identityVerified: false,
      paymentAuthorized: false,
      guidance: CELEPALM_SIMULATOR_PRODUCTION_REFUSAL,
    };
  }
  if (!input.handDetected) {
    return {
      purpose: "ux-research",
      identityVerified: false,
      paymentAuthorized: false,
      guidance: "Place a hand in the frame. This research view does not verify identity.",
    };
  }
  if (!input.lightingOk) {
    return {
      purpose: "ux-research",
      identityVerified: false,
      paymentAuthorized: false,
      guidance: "Improve lighting. This research view does not verify identity.",
    };
  }
  if (!input.motionLow) {
    return {
      purpose: "ux-research",
      identityVerified: false,
      paymentAuthorized: false,
      guidance: "Hold still. This research view does not verify identity.",
    };
  }
  return {
    purpose: "ux-research",
    identityVerified: false,
    paymentAuthorized: false,
    guidance: "Framing looks usable for research. This is not a palm match.",
  };
}
