/**
 * CelePalm biometric provider boundary.
 * The only provider today is unconfigured. It never stores templates,
 * never claims liveness, and never authorizes a payment.
 */

import { getCelePalmMatcher, type CelePalmMatchResult } from "@/lib/celepalm/matcher";

export type CelePalmLivenessResult = {
  live: false;
  reason: "SDK_REQUIRED" | "MATCHER_NOT_CONFIGURED";
};

export type CelePalmProvider = {
  id: "unconfigured" | "camera-visible-palm-low";
  recognizes: boolean;
  livenessAvailable: false;
  authorizesPayments: false;
  match(subjectId: string): Promise<CelePalmMatchResult>;
  checkLiveness(): Promise<CelePalmLivenessResult>;
};

export function getCelePalmProvider(): CelePalmProvider {
  const matcher = getCelePalmMatcher();
  return {
    id: matcher.id,
    recognizes: matcher.recognizes,
    livenessAvailable: false,
    authorizesPayments: false,
    match(subjectId: string) {
      return matcher.match({ subjectId });
    },
    async checkLiveness() {
      return { live: false, reason: matcher.recognizes ? "RGB_CAMERA_ONLY" : "SDK_REQUIRED" };
    },
  };
}
