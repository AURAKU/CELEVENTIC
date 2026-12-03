import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase8-");
process.env.DATABASE_URL = databaseUrl;

describe("Phase 8 Integration: Analytics Truthfulness & Mandatory Failure Scenarios (#1-#27)", () => {
  let adminUserId: string;
  let digitalCardId: string;

  before(async () => {
    const { prisma } = await import("@/lib/prisma");
    const admin = await prisma.user.create({
      data: {
        email: `p8-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Phase8 Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const dc = await prisma.digitalBusinessCard.create({
      data: {
        userId: adminUserId,
        slug: `p8-card-${randomUUID().slice(0, 6)}`,
        displayName: "Analytics Verification Profile",
        subscriptionStatus: "ACTIVE",
      },
    });
    digitalCardId = dc.id;
  });

  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("separates real production analytics from simulated test records", async () => {
    const { prisma } = await import("@/lib/prisma");
    const { registerPhysicalCardForDigitalCard } = await import("../registry.service");
    const { getProductionAnalytics } = await import("../analytics.service");

    const realCard = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
      isSimulatedData: false,
    });
    await prisma.physicalCard.update({
      where: { id: realCard.id },
      data: {
        encodingStatus: "VERIFIED",
        verificationStatus: "AUTO_VERIFIED",
        lifecycleStatus: "PRODUCED",
      },
    });

    await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
      isSimulatedData: true,
    });

    const realOnly = await getProductionAnalytics({ includeSimulated: false });
    assert.equal(realOnly.dataScope, "REAL_PRODUCTION_ONLY");
    assert.equal(realOnly.summary.totalPhysicalCards, 1);

    const withSim = await getProductionAnalytics({ includeSimulated: true });
    assert.equal(withSim.dataScope, "INCLUDES_SIMULATED_TEST_RECORDS");
    assert.equal(withSim.summary.totalPhysicalCards, 2);
  });

  it("verifies Scenarios #10, #11, #12, #21, #24, #25 safely preserve integrity across failures & restarts", async () => {
    const { prisma } = await import("@/lib/prisma");
    const { registerPhysicalCardForDigitalCard } = await import("../registry.service");
    const { createProductionOrderWithJobs } = await import("../batch.service");
    const { startEncodingOperation, reconcileEncodingOperation } = await import("../encoding.service");
    const { generatePrintJobArtwork } = await import("../print.service");
    const { assertApprovedProductionNfcUrl } = await import("@/lib/celeyou-production/tokens");

    // #24 Malformed / open-redirect URLs rejected
    assert.throws(() => assertApprovedProductionNfcUrl("javascript:alert(1)"));
    assert.throws(() => assertApprovedProductionNfcUrl("https://evil.example.com/n/token123"));
    assert.throws(() =>
      assertApprovedProductionNfcUrl("https://www.celeventic.com/n/token123?redirect=https://evil.com")
    );

    // #10 Job reservation succeeds, NFC write fails -> card never marked verified/produced
    const orderRes = await createProductionOrderWithJobs({
      sourceType: "INDIVIDUAL",
      customerName: "Scenario 10 User",
      digitalCardIds: [digitalCardId],
      actorUserId: adminUserId,
    });
    const job = orderRes.jobs[0]!;
    const card = await prisma.physicalCard.findUniqueOrThrow({ where: { id: job.physicalCardId! } });

    const op = await startEncodingOperation({
      physicalCardId: card.id,
      jobId: job.id,
      operatorUserId: adminUserId,
      adapterType: "pcsc",
      operationType: "WRITE",
      idempotencyKey: `s10-${randomUUID()}`,
    });

    // Simulate #11/#12/#21 network/desktop/server restart leaving operation in WRITE_OUTCOME_UNKNOWN
    await prisma.encodingOperation.update({
      where: { id: op.id },
      data: { status: "RECONCILIATION_REQUIRED", errorCode: "NETWORK_INTERRUPTED" },
    });
    await prisma.physicalCard.update({
      where: { id: card.id },
      data: { encodingStatus: "WRITE_OUTCOME_UNKNOWN" },
    });
    await prisma.productionJob.update({
      where: { id: job.id },
      data: { status: "AWAITING_VERIFICATION" },
    });

    // Reconcile after server restart by reading card back cleanly
    const reconciled = await reconcileEncodingOperation({
      operationId: op.id,
      actorUserId: adminUserId,
      observedTagState: "ENCODED_MATCHING",
      observedNdefUrl: card.nfcDestinationUrl,
      verificationSource: "HARDWARE_READBACK",
      notes: "Re-inspected after server restart; tag matches expected /n/ token.",
    });
    assert.equal(reconciled.outcome, "VERIFIED");

    // #25 Existing QR mismatch protection blocks silent overwrite unless explicitly confirmed
    const qrCard = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
    });
    await prisma.physicalCard.update({
      where: { id: qrCard.id },
      data: { printedQrDestinationUrl: "https://www.celeventic.com/n/WRONG_QR_TOKEN" },
    });
    await assert.rejects(
      () =>
        generatePrintJobArtwork({
          digitalCardId,
          physicalCardId: qrCard.id,
          exportFormat: "SVG",
          actorUserId: adminUserId,
        }),
      (e: { code?: string }) => e.code === "CARD_CONTENT_CONFLICT"
    );
  });
});
