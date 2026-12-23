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
  id: "unconfigured";
  recognizes: false;
  livenessAvailable: false;
  authorizesPayments: false;
  match(subjectId: string): Promise<CelePalmMatchResult>;
  checkLiveness(): Promise<CelePalmLivenessResult>;
};

export function getCelePalmProvider(): CelePalmProvider {
  const matcher = getCelePalmMatcher();
  return {
    id: "unconfigured",
    recognizes: false,
    livenessAvailable: false,
    authorizesPayments: false,
    match(subjectId: string) {
      return matcher.match({ subjectId });
    },
    async checkLiveness() {
      return { live: false, reason: "SDK_REQUIRED" };
    },
  };
}
