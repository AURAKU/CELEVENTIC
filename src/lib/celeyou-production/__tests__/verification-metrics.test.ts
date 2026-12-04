import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  categorizeCard,
  classifyOperation,
  computeCardVerificationBreakdown,
  computeOperationMetrics,
  type VerificationCardRow,
  type OperationRow,
} from "../verification-metrics";

const card = (over: Partial<VerificationCardRow> = {}): VerificationCardRow => ({
  verificationStatus: "UNVERIFIED",
  encodingStatus: "NOT_STARTED",
  qualityStatus: "PENDING",
  lifecycleStatus: "ASSIGNED",
  revokedAt: null,
  adapterUsed: null,
  ...over,
});
const auto = (o: Partial<VerificationCardRow> = {}) =>
  card({ verificationStatus: "AUTO_VERIFIED", encodingStatus: "VERIFIED", lifecycleStatus: "PRODUCED", adapterUsed: "pcsc", ...o });
const attested = (o: Partial<VerificationCardRow> = {}) =>
  card({ verificationStatus: "OPERATOR_ATTESTED", encodingStatus: "VERIFIED", lifecycleStatus: "PRODUCED", adapterUsed: "MANUAL_FALLBACK", ...o });

describe("card verification categories", () => {
  it("keeps auto-verified and operator-attested apart", () => {
    assert.equal(categorizeCard(auto()), "autoVerified");
    assert.equal(categorizeCard(attested()), "operatorAttested");
  });
  it("never counts an AUTO_VERIFIED claim with no hardware adapter as automatic", () => {
    assert.equal(categorizeCard(auto({ adapterUsed: "MANUAL_FALLBACK" })), "operatorAttested");
    assert.equal(categorizeCard(auto({ adapterUsed: null })), "operatorAttested");
  });
  it("classifies pending, failed and encoding-failed cards", () => {
    assert.equal(categorizeCard(card()), "verificationPending");
    assert.equal(categorizeCard(card({ encodingStatus: "WRITTEN_UNVERIFIED" })), "verificationPending");
    assert.equal(categorizeCard(card({ encodingStatus: "WRITE_OUTCOME_UNKNOWN" })), "verificationPending");
    assert.equal(categorizeCard(card({ encodingStatus: "FAILED" })), "encodingFailed");
    assert.equal(categorizeCard(card({ encodingStatus: "FAILED", verificationStatus: "VERIFICATION_FAILED" })), "verificationFailed");
  });
  it("revoked / rejected / replaced cards leave the verified counts", () => {
    for (const lifecycleStatus of ["LOST", "STOLEN", "DEFECTIVE", "REPLACED", "RETIRED"]) {
      assert.equal(categorizeCard(auto({ lifecycleStatus })), "revokedOrRejected", lifecycleStatus);
      assert.equal(categorizeCard(attested({ lifecycleStatus })), "revokedOrRejected", lifecycleStatus);
    }
    assert.equal(categorizeCard(auto({ revokedAt: new Date() })), "revokedOrRejected");
    assert.equal(categorizeCard(attested({ qualityStatus: "QUARANTINED" })), "revokedOrRejected");
    assert.equal(categorizeCard(auto({ qualityStatus: "FAILED" })), "revokedOrRejected");
  });
  it("a suspended (reversible) card keeps its verification category", () => {
    assert.equal(categorizeCard(attested({ lifecycleStatus: "SUSPENDED" })), "operatorAttested");
  });
});

describe("computeCardVerificationBreakdown — mixed states", () => {
  const cards: VerificationCardRow[] = [
    auto(), auto(), auto(),
    attested(), attested(), attested(), attested(),
    card(), card({ encodingStatus: "WRITTEN_UNVERIFIED" }),
    card({ verificationStatus: "VERIFICATION_FAILED", encodingStatus: "FAILED" }),
    card({ encodingStatus: "FAILED" }),
    auto({ lifecycleStatus: "REPLACED" }),
    attested({ revokedAt: new Date(), lifecycleStatus: "LOST" }),
    auto({ adapterUsed: "MANUAL_FALLBACK" }), // unbacked claim -> attested, flagged
  ];
  const b = computeCardVerificationBreakdown(cards);

  it("counts each evidence strength separately", () => {
    assert.equal(b.autoVerified, 3);
    assert.equal(b.operatorAttested, 5); // 4 attested + 1 unbacked AUTO claim
    assert.equal(b.verificationPending, 2);
    assert.equal(b.verificationFailed, 1);
    assert.equal(b.encodingFailed, 1);
    assert.equal(b.revokedOrRejected, 2);
  });
  it("categories sum to the total (dashboard reconciles with records)", () => {
    assert.equal(b.totalCards, cards.length);
    assert.equal(b.integrity.categoriesSumToTotal, true);
  });
  it("completed production is labelled and is auto + attested only", () => {
    assert.equal(b.completedProduction, b.autoVerified + b.operatorAttested);
    assert.match(b.completedProductionLabel, /not automatic hardware verification/i);
  });
  it("keeps the history of withdrawn cards and flags unbacked auto claims", () => {
    assert.equal(b.revokedOrRejectedPriorVerification.AUTO_VERIFIED, 1);
    assert.equal(b.revokedOrRejectedPriorVerification.OPERATOR_ATTESTED, 1);
    assert.equal(b.integrity.unbackedAutoVerifiedClaims, 1);
  });
  it("names the denominator of every percentage", () => {
    const p = b.percentages;
    assert.equal(p.autoVerifiedPctOfAllCards.denominatorCount, 14);
    assert.equal(p.autoVerifiedPctOfAllCards.value, Number(((3 / 14) * 100).toFixed(2)));
    assert.equal(p.automaticVerificationPctOfCompletedProduction.denominatorCount, 8);
    assert.equal(p.automaticVerificationPctOfCompletedProduction.value, 37.5);
    assert.equal(p.verificationFailurePctOfVerificationAttempted.denominatorCount, 9);
    assert.equal(p.verificationFailurePctOfVerificationAttempted.value, Number(((1 / 9) * 100).toFixed(2)));
  });
  it("attesting more cards cannot raise the automatic counts; failures cannot raise success counts", () => {
    const more = computeCardVerificationBreakdown([...cards, attested(), attested(), card({ verificationStatus: "VERIFICATION_FAILED", encodingStatus: "FAILED" })]);
    assert.equal(more.autoVerified, b.autoVerified);
    assert.equal(more.operatorAttested, b.operatorAttested + 2);
    assert.equal(more.completedProduction, b.completedProduction + 2);
    assert.equal(more.verificationFailed, b.verificationFailed + 1);
    assert.ok(more.percentages.automaticVerificationPctOfCompletedProduction.value! < b.percentages.automaticVerificationPctOfCompletedProduction.value!);
  });
  it("empty input yields null percentages (no divide-by-zero, no fake 0%)", () => {
    const e = computeCardVerificationBreakdown([]);
    assert.equal(e.totalCards, 0);
    assert.equal(e.percentages.autoVerifiedPctOfAllCards.value, null);
    assert.equal(e.integrity.categoriesSumToTotal, true);
  });
});

describe("encoding operation metrics", () => {
  const t0 = new Date("2026-12-01T10:00:00Z");
  const op = (o: Partial<OperationRow>): OperationRow => ({
    physicalCardId: "c1", status: "SUCCEEDED", adapterType: "pcsc", operationType: "WRITE", startedAt: t0,
    finishedAt: new Date(t0.getTime() + 1000), ...o,
  });

  it("classifies manual attestations and operator reconciliations as human evidence", () => {
    assert.equal(classifyOperation(op({ adapterType: "MANUAL_FALLBACK", operationType: "MANUAL_ATTEST" })), "MANUAL_ATTESTATION");
    assert.equal(classifyOperation(op({ reconciliationNotes: "inspected by hand" })), "OPERATOR_RECONCILED");
    assert.equal(classifyOperation(op({})), "HARDWARE");
  });
  it("manual attestations do not inflate hardware encoding success or durations", () => {
    const m = computeOperationMetrics([
      op({ physicalCardId: "a" }),
      op({ physicalCardId: "b", status: "FAILED", finishedAt: null }),
      op({ physicalCardId: "c", adapterType: "MANUAL_FALLBACK", operationType: "MANUAL_ATTEST", finishedAt: t0 }),
      op({ physicalCardId: "d", adapterType: "MANUAL_FALLBACK", operationType: "MANUAL_ATTEST", finishedAt: t0 }),
      op({ physicalCardId: "e", reconciliationNotes: "x", finishedAt: t0 }),
    ]);
    assert.equal(m.hardwareCardsAttempted, 2);
    assert.equal(m.hardwareCardsSucceeded, 1);
    assert.equal(m.percentages.hardwareEncodingSuccessPctOfCardsAttempted.value, 50);
    assert.equal(m.manualAttestationOperations, 2);
    assert.equal(m.operatorReconciledOperations, 1);
    assert.equal(m.avgEncodingMs, 1000); // zero-length manual ops excluded
  });
  it("repeated attempts on one card do not inflate or dilute per-card success", () => {
    const m = computeOperationMetrics([
      op({ physicalCardId: "a", status: "FAILED" }),
      op({ physicalCardId: "a", status: "FAILED" }),
      op({ physicalCardId: "a", status: "SUCCEEDED" }),
    ]);
    assert.equal(m.hardwareEncodingAttempts, 3);
    assert.equal(m.hardwareCardsAttempted, 1);
    assert.equal(m.hardwareCardsSucceeded, 1);
    assert.equal(m.percentages.hardwareEncodingSuccessPctOfCardsAttempted.value, 100);
    assert.equal(m.percentages.hardwareAttemptFailurePctOfAttempts.value, Number(((2 / 3) * 100).toFixed(2)));
  });
  it("no hardware operations yields null, not a fake 100% or 0%", () => {
    const m = computeOperationMetrics([op({ adapterType: "MANUAL_FALLBACK", operationType: "MANUAL_ATTEST" })]);
    assert.equal(m.percentages.hardwareEncodingSuccessPctOfCardsAttempted.value, null);
  });
});
