/**
 * A route is VERIFIED only when the journey evidence covers behavior and data.
 * An HTTP status, by itself, is not evidence.
 */

export const JOURNEY_GROUPS = [
  "public-navigation",
  "authentication",
  "invitations",
  "celeyou",
  "ticketing",
  "marketplace",
  "messaging",
  "wallet",
  "administration",
  "vendor-operations",
  "media",
  "authorization",
] as const;

export type JourneyGroup = (typeof JOURNEY_GROUPS)[number];

export type EvidenceState = "exercised" | "not_applicable" | "not_run";

export type JourneyEvidence = {
  routeId: string;
  group: JourneyGroup;
  authentication: EvidenceState;
  authorization: EvidenceState;
  /** What the route did, in words. A status code does not count. */
  functional: string[];
  /** Rows or balances that were read back after the request. */
  database: string[];
  /** Rejected inputs and the state they left behind. */
  negative: string[];
};

export function classificationFromEvidence(evidence: JourneyEvidence): "VERIFIED" | "PARTIALLY_VERIFIED" | "NOT_TESTED" {
  const functional = evidence.functional.filter((item) => item.trim() && !isStatusOnly(item));
  const database = evidence.database.filter((item) => item.trim());
  const negative = evidence.negative.filter((item) => item.trim() && !isStatusOnly(item));
  const accessReady =
    evidence.authentication !== "not_run" && evidence.authorization !== "not_run";
  if (functional.length === 0 && database.length === 0 && negative.length === 0) return "NOT_TESTED";
  if (functional.length > 0 && database.length > 0 && negative.length > 0 && accessReady) return "VERIFIED";
  return "PARTIALLY_VERIFIED";
}

function isStatusOnly(item: string): boolean {
  return /^(https?:\/\/\S+\s+)?(http\s+)?(200|201|401|403|404|409|500)$/i.test(item.trim());
}
