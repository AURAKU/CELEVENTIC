import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase91-analytics-");
process.env.DATABASE_URL = databaseUrl;

/**
 * Phase 9.1 — analytics integrity.
 * Operator-attested production must never be counted as automatically verified, and every dashboard figure must
 * reconcile with the underlying records. Attestations, lifecycle changes and card creation use the REAL services.
 * The two AUTO_VERIFIED cards are seeded directly because no hardware-readback-capable reader exists in this
 * environment: that part is SIMULATED evidence of what a supported reader would record (adapterUsed = a hardware adapter).
 */
describe("Phase 9.1 — verification analytics integrity (isolated DB)", () => {
  let adminUserId: string;
  let digitalCardId: string;
  const ids: Record<string, string> = {};

  const db = async () => (await import("@/lib/prisma")).prisma;

  async function newCard(key: string) {
    const { registerPhysicalCardForDigitalCard } = await import("../registry.service");
    const c = await registerPhysicalCardForDigitalCard({ digitalCardId, actorUserId: adminUserId, isSimulatedData: false });
    ids[key] = c.id;
    return c;
  }
  async function attest(key: string) {
    const { recordManualEncodingAttestation } = await import("../encoding.service");
    const prisma = await db();
    const card = await prisma.physicalCard.findUniqueOrThrow({ where: { id: ids[key] } });
    return recordManualEncodingAttestation({
      physicalCardId: card.id,
      actorUserId: adminUserId,
      attestedReadbackUrl: card.nfcDestinationUrl,
      externalToolUsed: "NFC Tools (iPhone)",
      confirmedTestedOnPhone: true,
    });
  }
  async function analytics() {
    const { getProductionAnalytics } = await import("../analytics.service");
    return getProductionAnalytics({ includeSimulated: false });
  }

  before(async () => {
    const prisma = await db();
    const admin = await prisma.user.create({
      data: { email: `p91-${randomUUID().slice(0, 6)}@celeventic.test`, name: "P91 Admin", role: "SUPER_ADMIN", status: "ACTIVE" },
    });
    adminUserId = admin.id;
    const dc = await prisma.digitalBusinessCard.create({
      data: { userId: adminUserId, slug: `p91-${randomUUID().slice(0, 6)}`, displayName: "P91 Profile", subscriptionStatus: "ACTIVE" },
    });
    digitalCardId = dc.id;
  });

  after(async () => {
    await (await db()).$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("an operator attestation (real service) never increases automatic verification", async () => {
    await newCard("att1");
    const res = await attest("att1");
    assert.equal(res.physicalCard.verificationStatus, "OPERATOR_ATTESTED");
    assert.equal(res.physicalCard.adapterUsed, "MANUAL_FALLBACK");
    const a = await analytics();
    assert.equal(a.summary.autoVerifiedCards, 0);
    assert.equal(a.summary.operatorAttestedCards, 1);
    assert.equal(a.summary.completedProductionCards, 1);
    assert.equal(a.summary.encodingSuccessRatePct, 0, "a manual attestation is not a hardware encoding success");
    assert.equal(a.operations.hardwareEncodingAttempts, 0);
    assert.equal(a.operations.manualAttestationOperations, 1);
  });

  it("builds a mixed-state fixture through real flows", async () => {
    const prisma = await db();
    const { applyPhysicalCardLifecycleAction } = await import("../registry.service");

    await newCard("att2"); await attest("att2");
    await newCard("attLost"); await attest("attLost");
    await newCard("attReplaced"); await attest("attReplaced");
    // lifecycle changes through the real service
    await applyPhysicalCardLifecycleAction({ physicalCardId: ids.attLost, action: "lost", actorUserId: adminUserId, reason: "Reported lost by customer" });
    await applyPhysicalCardLifecycleAction({ physicalCardId: ids.attReplaced, action: "replace", actorUserId: adminUserId, reason: "Replacement issued to customer" });

    // SIMULATED hardware-readback outcomes (no capable reader available): hardware adapter recorded
    for (const k of ["auto1", "auto2"]) {
      await newCard(k);
      await prisma.physicalCard.update({
        where: { id: ids[k] },
        data: { encodingStatus: "VERIFIED", verificationStatus: "AUTO_VERIFIED", lifecycleStatus: "PRODUCED", adapterUsed: "pcsc", verifiedAt: new Date() },
      });
      await prisma.encodingOperation.create({
        data: { idempotencyKey: `p91-${k}`, physicalCardId: ids[k], operatorUserId: adminUserId, adapterType: "pcsc", operationType: "WRITE", status: "SUCCEEDED", correlationId: randomUUID(), finishedAt: new Date(Date.now() + 800) },
      });
    }
    // a card that needed 3 attempts (2 failures then success) must count once
    await prisma.encodingOperation.createMany({
      data: [
        { idempotencyKey: "p91-auto1-f1", physicalCardId: ids.auto1, adapterType: "pcsc", operationType: "WRITE", status: "FAILED", correlationId: randomUUID() },
        { idempotencyKey: "p91-auto1-f2", physicalCardId: ids.auto1, adapterType: "pcsc", operationType: "WRITE", status: "FAILED", correlationId: randomUUID() },
      ],
    });
    // pending, verification-failed, encoding-failed
    await newCard("pending");
    await newCard("vfail");
    await prisma.physicalCard.update({ where: { id: ids.vfail }, data: { encodingStatus: "FAILED", verificationStatus: "VERIFICATION_FAILED" } });
    await newCard("efail");
    await prisma.physicalCard.update({ where: { id: ids.efail }, data: { encodingStatus: "FAILED" } });
    // a data-integrity trap: AUTO_VERIFIED claim with no hardware behind it
    await newCard("unbacked");
    await prisma.physicalCard.update({ where: { id: ids.unbacked }, data: { encodingStatus: "VERIFIED", verificationStatus: "AUTO_VERIFIED", lifecycleStatus: "PRODUCED", adapterUsed: "MANUAL_FALLBACK", verifiedAt: new Date() } });
    // a simulated card must stay out of real analytics
    const { registerPhysicalCardForDigitalCard } = await import("../registry.service");
    await registerPhysicalCardForDigitalCard({ digitalCardId, actorUserId: adminUserId, isSimulatedData: true });
  });

  it("separates every classification and the categories sum to the card total", async () => {
    const a = await analytics();
    const s = a.summary;
    assert.equal(s.autoVerifiedCards, 2);
    assert.equal(s.operatorAttestedCards, 3 /* att1, att2 + unbacked claim */);
    assert.equal(s.revokedOrRejectedCards, 2 /* lost + replaced */);
    assert.equal(s.verificationFailedCards, 1);
    assert.equal(s.encodingFailedCards, 1);
    assert.equal(s.verificationPendingCards, 2 /* pending + the replacement card */);
    assert.equal(s.completedProductionCards, s.autoVerifiedCards + s.operatorAttestedCards);
    assert.match(s.completedProductionLabel, /not automatic hardware verification/i);
    assert.equal(
      s.autoVerifiedCards + s.operatorAttestedCards + s.verificationPendingCards + s.verificationFailedCards + s.encodingFailedCards + s.revokedOrRejectedCards,
      s.totalPhysicalCards
    );
    assert.equal(a.verification.integrity.categoriesSumToTotal, true);
    assert.equal(a.verification.integrity.unbackedAutoVerifiedClaims, 1);
    assert.equal((s as Record<string, unknown>).verifiedCards, undefined, "the merged 'verifiedCards' figure is gone");
  });

  it("reconciles with the underlying database records (independent query)", async () => {
    const prisma = await db();
    const a = await analytics();
    const total = await prisma.physicalCard.count({ where: { isSimulatedData: false } });
    assert.equal(a.summary.totalPhysicalCards, total);
    const rawAuto = await prisma.physicalCard.count({
      where: { isSimulatedData: false, verificationStatus: "AUTO_VERIFIED", adapterUsed: { notIn: ["MANUAL_FALLBACK"] }, revokedAt: null, lifecycleStatus: { notIn: ["LOST", "STOLEN", "DEFECTIVE", "REPLACED", "RETIRED"] }, qualityStatus: { notIn: ["FAILED", "QUARANTINED"] } },
    });
    assert.equal(a.summary.autoVerifiedCards, rawAuto);
    const rawAttestOps = await prisma.encodingOperation.count({ where: { operationType: "MANUAL_ATTEST" } });
    assert.equal(a.summary.manualAttestationOperations, rawAttestOps);
  });

  it("history of withdrawn cards is retained, not dropped", async () => {
    const a = await analytics();
    assert.equal(a.verification.revokedOrRejectedPriorVerification.OPERATOR_ATTESTED, 2);
  });

  it("hardware encoding success is per card, hardware-only, with named denominators", async () => {
    const a = await analytics();
    // hardware attempts: auto1 x3 (2 failed + 1 ok), auto2 x1 ok -> 4 attempts over 2 cards, both eventually succeeded
    assert.equal(a.operations.hardwareEncodingAttempts, 4);
    assert.equal(a.operations.hardwareCardsAttempted, 2);
    assert.equal(a.operations.hardwareCardsSucceeded, 2);
    assert.equal(a.summary.encodingSuccessRatePct, 100);
    assert.equal(a.operations.percentages.hardwareEncodingSuccessPctOfCardsAttempted.denominator, "distinctCardsWithHardwareEncodingAttempt");
    assert.equal(a.operations.percentages.hardwareAttemptFailurePctOfAttempts.value, 50);
    assert.equal(a.verification.percentages.automaticVerificationPctOfCompletedProduction.denominatorCount, a.summary.completedProductionCards);
    // manual attestations are zero-length; they must not drag the average down
    assert.ok(a.summary.avgEncodingMs >= 0 && a.operations.manualAttestationOperations >= 4);
  });

  it("repeated attestation of the same card does not inflate card totals or automatic counts", async () => {
    const before = await analytics();
    await attest("att1");
    await attest("att1");
    const after = await analytics();
    assert.equal(after.summary.totalPhysicalCards, before.summary.totalPhysicalCards);
    assert.equal(after.summary.operatorAttestedCards, before.summary.operatorAttestedCards);
    assert.equal(after.summary.autoVerifiedCards, before.summary.autoVerifiedCards);
    assert.equal(after.summary.completedProductionCards, before.summary.completedProductionCards);
    assert.equal(after.summary.encodingSuccessRatePct, before.summary.encodingSuccessRatePct);
    assert.equal(after.summary.manualAttestationOperations, before.summary.manualAttestationOperations + 2, "operations are counted as operations, separately");
  });

  it("the daily series reports auto-verified and attested separately", async () => {
    const a = await analytics();
    const day = a.dailySeries.reduce(
      (acc, d) => ({ produced: acc.produced + d.produced, auto: acc.auto + d.autoVerified, att: acc.att + d.operatorAttested, done: acc.done + d.completedProduction }),
      { produced: 0, auto: 0, att: 0, done: 0 }
    );
    assert.equal(day.produced, a.summary.totalPhysicalCards);
    assert.equal(day.auto, a.summary.autoVerifiedCards);
    assert.equal(day.att, a.summary.operatorAttestedCards);
    assert.equal(day.done, a.summary.completedProductionCards);
    for (const d of a.dailySeries) assert.equal((d as Record<string, unknown>).verified, undefined);
  });

  it("the batch completion report separates the same classifications", async () => {
    const prisma = await db();
    const { getBatchCompletionReport } = await import("../batch.service");
    const batch = await prisma.productionBatch.create({ data: { batchCode: `P91-${randomUUID().slice(0, 6)}`, name: "P91 mixed batch" } });
    for (const k of ["auto1", "att1", "attLost", "pending", "vfail", "unbacked"]) {
      await prisma.productionJob.create({ data: { jobCode: `P91J-${k}-${randomUUID().slice(0, 4)}`, batchId: batch.id, digitalCardId, physicalCardId: ids[k] } });
    }
    await prisma.productionJob.create({ data: { jobCode: `P91J-nocard-${randomUUID().slice(0, 4)}`, batchId: batch.id, digitalCardId } });
    const r = await getBatchCompletionReport(batch.id);
    assert.equal((r as Record<string, unknown>).verifiedCount, undefined);
    assert.equal(r.verification.autoVerified, 1);
    assert.equal(r.verification.operatorAttested, 2 /* att1 + unbacked claim */);
    assert.equal(r.verification.revokedOrRejected, 1);
    assert.equal(r.verification.verificationPending, 1);
    assert.equal(r.verification.verificationFailed, 1);
    assert.equal(r.verification.completedProduction, 3);
    assert.equal(r.jobsWithoutPhysicalCard, 1);
  });

  it("the command-center overview splits today's completions", async () => {
    const { getProductionCommandCenterOverview } = await import("../overview.service");
    const o = await getProductionCommandCenterOverview();
    const m = o.metrics;
    assert.equal(m.autoVerifiedToday, 2);
    assert.equal(m.producedToday, m.autoVerifiedToday + m.operatorAttestedToday);
    assert.ok(m.operatorAttestedToday >= 3);
  });

  it("failed verification cannot raise successful verification counts", async () => {
    const prisma = await db();
    const before = await analytics();
    await newCard("lateFail");
    await prisma.physicalCard.update({ where: { id: ids.lateFail }, data: { encodingStatus: "FAILED", verificationStatus: "VERIFICATION_FAILED" } });
    const after = await analytics();
    assert.equal(after.summary.autoVerifiedCards, before.summary.autoVerifiedCards);
    assert.equal(after.summary.operatorAttestedCards, before.summary.operatorAttestedCards);
    assert.equal(after.summary.completedProductionCards, before.summary.completedProductionCards);
    assert.equal(after.summary.verificationFailedCards, before.summary.verificationFailedCards + 1);
  });
});
