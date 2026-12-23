/**
 * CelePalm provider adapters.
 * All commercial matchers stay unconfigured. Client-supplied match booleans are ignored.
 * 1:N identification remains separately gated and is not exposed.
 */

export type CelePalmProviderKind = "palm-print" | "palm-vein" | "combined";

export type CelePalmProviderHealth = {
  id: string;
  kind: CelePalmProviderKind;
  version: string;
  healthy: false;
  matchingEnabled: false;
  identificationEnabled: false;
};

export type CelePalmBoundMatchRequest = {
  subjectId: string;
  deviceSerial: string;
  challenge: string;
  clientClaimedMatch?: unknown;
};

export type CelePalmBoundMatchResult = {
  matched: false;
  live: false;
  confidence: 0;
  reason: "MATCHER_NOT_CONFIGURED" | "CLIENT_MATCH_BOOLEAN_REJECTED" | "IDENTIFICATION_GATED";
  templateWritten: false;
  authorizesPayments: false;
};

const KINDS: CelePalmProviderKind[] = ["palm-print", "palm-vein", "combined"];

export function listCelePalmProviderAdapters(): CelePalmProviderHealth[] {
  return KINDS.map((kind) => ({
    id: `unconfigured-${kind}`,
    kind,
    version: "0",
    healthy: false,
    matchingEnabled: false,
    identificationEnabled: false,
  }));
}

export function verifyCelePalmOneToOne(request: CelePalmBoundMatchRequest): CelePalmBoundMatchResult {
  if (request.clientClaimedMatch !== undefined) {
    return {
      matched: false,
      live: false,
      confidence: 0,
      reason: "CLIENT_MATCH_BOOLEAN_REJECTED",
      templateWritten: false,
      authorizesPayments: false,
    };
  }
  if (!request.deviceSerial.trim() || !request.challenge.trim()) {
    return {
      matched: false,
      live: false,
      confidence: 0,
      reason: "MATCHER_NOT_CONFIGURED",
      templateWritten: false,
      authorizesPayments: false,
    };
  }
  return {
    matched: false,
    live: false,
    confidence: 0,
    reason: "MATCHER_NOT_CONFIGURED",
    templateWritten: false,
    authorizesPayments: false,
  };
}

export function identifyCelePalmOneToMany(): CelePalmBoundMatchResult {
  return {
    matched: false,
    live: false,
    confidence: 0,
    reason: "IDENTIFICATION_GATED",
    templateWritten: false,
    authorizesPayments: false,
  };
}
