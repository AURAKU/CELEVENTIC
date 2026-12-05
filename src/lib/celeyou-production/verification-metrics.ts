/**
 * Single source of truth for production verification metrics.
 *
 * Machine read-back (AUTO_VERIFIED) and human attestation (OPERATOR_ATTESTED) are different strengths of evidence.
 * Every dashboard, report and batch summary must count them separately; a combined figure is only ever exposed as
 * `completedProduction`, explicitly labelled as NOT automatic hardware verification.
 *
 * Each card falls into exactly ONE category (so the categories always sum to the card total), by precedence:
 *   1. revokedOrRejected  — revoked, lost/stolen/defective/replaced/retired, or quality FAILED/QUARANTINED.
 *                           Such cards are not valid production output; their prior verification is kept as history
 *                           in `revokedOrRejectedPriorVerification` so nothing is silently lost.
 *   2. verificationFailed — a verification was attempted and did not match.
 *   3. encodingFailed     — the write failed.
 *   4. autoVerified       — AUTO_VERIFIED backed by a hardware adapter (not the manual fallback).
 *   5. operatorAttested   — OPERATOR_ATTESTED, plus any AUTO_VERIFIED claim that has no hardware backing (flagged).
 *   6. verificationPending— everything else (not started, in progress, written-unverified, unknown outcome).
 */

export const WITHDRAWN_LIFECYCLE_STATUSES: ReadonlySet<string> = new Set([
  "LOST",
  "STOLEN",
  "DEFECTIVE",
  "REPLACED",
  "RETIRED",
]);
export const REJECTED_QUALITY_STATUSES: ReadonlySet<string> = new Set(["FAILED", "QUARANTINED"]);

export const MANUAL_ADAPTER = "MANUAL_FALLBACK";

export type VerificationCardRow = {
  verificationStatus: string;
  encodingStatus: string;
  qualityStatus: string;
  lifecycleStatus: string;
  revokedAt?: Date | null;
  adapterUsed?: string | null;
};

export type VerificationCategory =
  | "revokedOrRejected"
  | "verificationFailed"
  | "encodingFailed"
  | "autoVerified"
  | "operatorAttested"
  | "verificationPending";

export type PriorVerification = "AUTO_VERIFIED" | "OPERATOR_ATTESTED" | "VERIFICATION_FAILED" | "NONE";

export function isRevokedOrRejected(c: VerificationCardRow): boolean {
  return (
    Boolean(c.revokedAt) ||
    WITHDRAWN_LIFECYCLE_STATUSES.has(c.lifecycleStatus) ||
    REJECTED_QUALITY_STATUSES.has(c.qualityStatus)
  );
}

/** True when an AUTO_VERIFIED claim has no hardware adapter behind it (data integrity problem, never counted as auto). */
export function isUnbackedAutoVerified(c: VerificationCardRow): boolean {
  return c.verificationStatus === "AUTO_VERIFIED" && (!c.adapterUsed || c.adapterUsed === MANUAL_ADAPTER);
}

export function priorVerificationOf(c: VerificationCardRow): PriorVerification {
  if (c.verificationStatus === "AUTO_VERIFIED") return isUnbackedAutoVerified(c) ? "OPERATOR_ATTESTED" : "AUTO_VERIFIED";
  if (c.verificationStatus === "OPERATOR_ATTESTED") return "OPERATOR_ATTESTED";
  if (c.verificationStatus === "VERIFICATION_FAILED") return "VERIFICATION_FAILED";
  return "NONE";
}

export function categorizeCard(c: VerificationCardRow): VerificationCategory {
  if (isRevokedOrRejected(c)) return "revokedOrRejected";
  if (c.verificationStatus === "VERIFICATION_FAILED") return "verificationFailed";
  if (c.encodingStatus === "FAILED") return "encodingFailed";
  if (c.verificationStatus === "AUTO_VERIFIED") return isUnbackedAutoVerified(c) ? "operatorAttested" : "autoVerified";
  if (c.verificationStatus === "OPERATOR_ATTESTED") return "operatorAttested";
  return "verificationPending";
}

const pct = (num: number, den: number): number | null => (den > 0 ? Number(((num / den) * 100).toFixed(2)) : null);

export function computeCardVerificationBreakdown(cards: readonly VerificationCardRow[]) {
  const counts: Record<VerificationCategory, number> = {
    revokedOrRejected: 0,
    verificationFailed: 0,
    encodingFailed: 0,
    autoVerified: 0,
    operatorAttested: 0,
    verificationPending: 0,
  };
  const priorOfWithdrawn: Record<PriorVerification, number> = {
    AUTO_VERIFIED: 0,
    OPERATOR_ATTESTED: 0,
    VERIFICATION_FAILED: 0,
    NONE: 0,
  };
  let unbackedAutoVerifiedClaims = 0;
  for (const c of cards) {
    const cat = categorizeCard(c);
    counts[cat] += 1;
    if (cat === "revokedOrRejected") priorOfWithdrawn[priorVerificationOf(c)] += 1;
    if (isUnbackedAutoVerified(c)) unbackedAutoVerifiedClaims += 1;
  }
  const totalCards = cards.length;
  const completedProduction = counts.autoVerified + counts.operatorAttested;
  const verificationAttempted = completedProduction + counts.verificationFailed;

  return {
    totalCards,
    ...counts,
    /** auto + attested. NOT automatic hardware verification. */
    completedProduction,
    completedProductionLabel: "Completed production (auto-verified + operator-attested) — not automatic hardware verification",
    revokedOrRejectedPriorVerification: priorOfWithdrawn,
    integrity: {
      /** AUTO_VERIFIED claims with no hardware adapter behind them; counted as operator-attested, never as auto. */
      unbackedAutoVerifiedClaims,
      categoriesSumToTotal:
        counts.revokedOrRejected + counts.verificationFailed + counts.encodingFailed + counts.autoVerified +
          counts.operatorAttested + counts.verificationPending === totalCards,
    },
    /** Every percentage names its denominator so it can never be misread. */
    percentages: {
      autoVerifiedPctOfAllCards: { value: pct(counts.autoVerified, totalCards), denominator: "allCards", denominatorCount: totalCards },
      operatorAttestedPctOfAllCards: { value: pct(counts.operatorAttested, totalCards), denominator: "allCards", denominatorCount: totalCards },
      completedProductionPctOfAllCards: { value: pct(completedProduction, totalCards), denominator: "allCards", denominatorCount: totalCards },
      automaticVerificationPctOfCompletedProduction: {
        value: pct(counts.autoVerified, completedProduction),
        denominator: "completedProduction",
        denominatorCount: completedProduction,
      },
      verificationFailurePctOfVerificationAttempted: {
        value: pct(counts.verificationFailed, verificationAttempted),
        denominator: "completedProduction+verificationFailed",
        denominatorCount: verificationAttempted,
      },
    },
  };
}

// ---- Encoding operations -------------------------------------------------------------------------------------

export type OperationRow = {
  physicalCardId?: string | null;
  status: string;
  adapterType?: string | null;
  operationType?: string | null;
  operatorUserId?: string | null;
  reconciliationNotes?: string | null;
  startedAt: Date;
  finishedAt?: Date | null;
};

export type OperationKind = "MANUAL_ATTESTATION" | "OPERATOR_RECONCILED" | "HARDWARE";

/** Manual attestations and operator reconciliations are human evidence, never hardware encoding successes. */
export function classifyOperation(o: OperationRow): OperationKind {
  if (o.operationType === "MANUAL_ATTEST" || o.adapterType === MANUAL_ADAPTER) return "MANUAL_ATTESTATION";
  if (o.status === "SUCCEEDED" && o.reconciliationNotes) return "OPERATOR_RECONCILED";
  return "HARDWARE";
}

export function computeOperationMetrics(ops: readonly OperationRow[]) {
  const hardware = ops.filter((o) => classifyOperation(o) === "HARDWARE");
  const manual = ops.filter((o) => classifyOperation(o) === "MANUAL_ATTESTATION");
  const reconciled = ops.filter((o) => classifyOperation(o) === "OPERATOR_RECONCILED");

  const hardwareSucceeded = hardware.filter((o) => o.status === "SUCCEEDED");
  const hardwareFailed = hardware.filter((o) => o.status === "FAILED" || o.status === "RECONCILIATION_REQUIRED");

  // Per card, not per attempt: three retries on one card must not look like three cards or dilute the rate.
  const attemptedCards = new Set(hardware.map((o) => o.physicalCardId ?? `op:${o.startedAt.getTime()}`));
  const succeededCards = new Set(hardwareSucceeded.map((o) => o.physicalCardId ?? `op:${o.startedAt.getTime()}`));

  const durations = hardwareSucceeded
    .filter((o) => o.finishedAt)
    .map((o) => o.finishedAt!.getTime() - o.startedAt.getTime())
    .filter((ms) => ms >= 0);
  const avgEncodingMs = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

  return {
    totalOperations: ops.length,
    hardwareEncodingAttempts: hardware.length,
    hardwareEncodingSucceededAttempts: hardwareSucceeded.length,
    hardwareEncodingFailedAttempts: hardwareFailed.length,
    hardwareCardsAttempted: attemptedCards.size,
    hardwareCardsSucceeded: succeededCards.size,
    manualAttestationOperations: manual.length,
    operatorReconciledOperations: reconciled.length,
    avgEncodingMs,
    percentages: {
      hardwareEncodingSuccessPctOfCardsAttempted: {
        value: pct(succeededCards.size, attemptedCards.size),
        denominator: "distinctCardsWithHardwareEncodingAttempt",
        denominatorCount: attemptedCards.size,
      },
      hardwareAttemptFailurePctOfAttempts: {
        value: pct(hardwareFailed.length, hardware.length),
        denominator: "hardwareEncodingAttempts",
        denominatorCount: hardware.length,
      },
    },
  };
}
