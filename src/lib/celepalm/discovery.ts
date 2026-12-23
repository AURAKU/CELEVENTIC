/**
 * Public CeleYou discovery via CelePalm.
 * A profile is resolved only after a reliable approved match AND every policy gate.
 * Matching is unconfigured, so this path always fails closed and never returns a profile.
 */

import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { identifyCelePalmOneToMany, verifyCelePalmOneToOne } from "@/lib/celepalm/provider-adapters";
import { runCelePalmFailClosedPipeline } from "@/lib/celepalm/scanner-pipeline";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";

export type CelePalmDiscoveryGates = {
  credentialActive: boolean;
  publicDiscoveryOptIn: boolean;
  profilePublished: boolean;
  entitlementActive: boolean;
  revoked: boolean;
  suspended: boolean;
  actionPermitted: boolean;
  challengeValid: boolean;
  privacySatisfied: boolean;
};

export type CelePalmDiscoveryResult = {
  matched: false;
  resolved: false;
  redirectUrl: null;
  profile: null;
  privateContact: null;
  wallet: null;
  candidates: null;
  publicOneToMany: false;
  authorizesPayments: false;
  reason: string;
  alternatives: {
    qr: true;
    nfc: true;
    profileLink: true;
  };
};

const CLOSED_ALTERNATIVES = { qr: true, nfc: true, profileLink: true } as const;

export function emptyDiscoveryGates(): CelePalmDiscoveryGates {
  return {
    credentialActive: false,
    publicDiscoveryOptIn: false,
    profilePublished: false,
    entitlementActive: false,
    revoked: true,
    suspended: false,
    actionPermitted: false,
    challengeValid: false,
    privacySatisfied: false,
  };
}

export function evaluateCelePalmDiscoveryGates(gates: CelePalmDiscoveryGates): {
  permitted: boolean;
  reason: string | null;
} {
  if (gates.revoked) return { permitted: false, reason: "CREDENTIAL_REVOKED" };
  if (gates.suspended) return { permitted: false, reason: "CHANNEL_SUSPENDED" };
  if (!gates.credentialActive) return { permitted: false, reason: "CREDENTIAL_INACTIVE" };
  if (!gates.publicDiscoveryOptIn) return { permitted: false, reason: "PUBLIC_DISCOVERY_OPT_OUT" };
  if (!gates.profilePublished) return { permitted: false, reason: "PROFILE_UNPUBLISHED" };
  if (!gates.entitlementActive) return { permitted: false, reason: "ENTITLEMENT_INACTIVE" };
  if (!gates.actionPermitted) return { permitted: false, reason: "ACTION_NOT_PERMITTED" };
  if (!gates.challengeValid) return { permitted: false, reason: "CHALLENGE_INVALID" };
  if (!gates.privacySatisfied) return { permitted: false, reason: "PRIVACY_UNSATISFIED" };
  return { permitted: true, reason: null };
}

function closed(reason: string): CelePalmDiscoveryResult {
  return {
    matched: false,
    resolved: false,
    redirectUrl: null,
    profile: null,
    privateContact: null,
    wallet: null,
    candidates: null,
    publicOneToMany: false,
    authorizesPayments: false,
    reason,
    alternatives: CLOSED_ALTERNATIVES,
  };
}

export async function attemptCelePalmPublicDiscovery(input: {
  body?: unknown;
  assistedSubjectId?: string | null;
  deviceSerial?: string | null;
  challenge?: string | null;
  gates?: CelePalmDiscoveryGates;
}): Promise<CelePalmDiscoveryResult> {
  const claims = refuseCelePalmClientClaims(input.body ?? null);
  if (!claims.ok) return closed(claims.code);

  const oneToMany = identifyCelePalmOneToMany();
  if (oneToMany.reason === "IDENTIFICATION_GATED") {
    // Public 1:N stays off. QR/NFC-assisted 1:1 still cannot match without a provider.
  }

  if (input.assistedSubjectId) {
    const oneToOne = verifyCelePalmOneToOne({
      subjectId: input.assistedSubjectId,
      deviceSerial: input.deviceSerial ?? "",
      challenge: input.challenge ?? "",
      clientClaimedMatch:
        input.body && typeof input.body === "object" && input.body !== null && "clientClaimedMatch" in input.body
          ? (input.body as { clientClaimedMatch?: unknown }).clientClaimedMatch
          : undefined,
    });
    if (!oneToOne.matched) {
      runCelePalmFailClosedPipeline({ captureAttempted: true, recognitionReason: oneToOne.reason });
      return closed(oneToOne.reason);
    }
  }

  const matcher = getCelePalmMatcher();
  const match = await matcher.match({ subjectId: input.assistedSubjectId || "guest-session" });
  runCelePalmFailClosedPipeline({ captureAttempted: true, recognitionReason: match.reason });
  if (!match.matched) return closed(match.reason);

  const gates = evaluateCelePalmDiscoveryGates(input.gates ?? emptyDiscoveryGates());
  if (!gates.permitted) return closed(gates.reason ?? "DISCOVERY_GATES_FAILED");

  // Unreachable while matcher.recognizes is false. Kept so a future provider still cannot skip gates.
  return closed("MATCHER_NOT_CONFIGURED");
}

export function celePalmPublicOneToManyEnabled(): false {
  return false;
}
