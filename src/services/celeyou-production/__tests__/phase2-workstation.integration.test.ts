import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-prod-phase2-");
process.env.DATABASE_URL = databaseUrl;

type Prisma = typeof import("@/lib/prisma")["prisma"];
let prisma: Prisma;

async function db() {
  if (!prisma) ({ prisma } = await import("@/lib/prisma"));
  return prisma;
}

describe("Phase 2 Integration: Workstation Context, Manual Fallback, Journal & Reconciliation", () => {
  let adminUserId: string;
  let customerId: string;
  let cardAId: string;
  let cardAPublicToken: string;
  let cardBId: string;

  before(async () => {
    const client = await db();
    const admin = await client.user.create({
      data: {
        email: `p2-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Phase2 Operator",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const cust = await client.user.create({
      data: {
        email: `p2-cust-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Kwame Boateng",
        role: "ORGANIZER",
        status: "ACTIVE",
      },
    });
    customerId = cust.id;

    cardAPublicToken = `qr_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
    const cardA = await client.digitalBusinessCard.create({
      data: {
        userId: customerId,
        slug: `kwame-${randomUUID().slice(0, 6)}`,
        publicToken: cardAPublicToken,
        displayName: "Kwame Boateng",
        company: "Accra Ventures",
        subscriptionStatus: "ACTIVE",
      },
    });
    cardAId = cardA.id;

    const cardB = await client.digitalBusinessCard.create({
      data: {
        userId: customerId,
        slug: `kwame-exec-${randomUUID().slice(0, 6)}`,
        publicToken: `qr_${randomUUID().replace(/-/g, "").slice(0, 14)}`,
        displayName: "Kwame Boateng Exec",
        subscriptionStatus: "ACTIVE",
      },
    });
    cardBId = cardB.id;
  });

  after(async () => {
    if (prisma) await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("loads paginated workstation context cleanly and seeds default SKUs", async () => {
    const { getWorkstationContext } = await import("@/services/celeyou-production/encoding.service");
    const ctx = await getWorkstationContext({ cardPage: 1, cardLimit: 5 });
    assert.ok(ctx.cards.total >= 2);
    assert.ok(ctx.skus.length > 0);
    assert.equal(ctx.workstations.length, 0); // Honest: no fake workstations
  });

  it("prevents assigning a physical chip UID already bound to another digital card", async () => {
    const { assignPhysicalCardAtWorkstation } = await import(
      "@/services/celeyou-production/encoding.service"
    );
    const sharedUid = "04:AA:BB:CC:11:22:33";
    const card1 = await assignPhysicalCardAtWorkstation({
      digitalCardId: cardAId,
      actorUserId: adminUserId,
      nfcUid: sharedUid,
      chipTechnology: "NTAG213",
    });
    assert.equal(card1.nfcUid, sharedUid);

    await assert.rejects(
      () =>
        assignPhysicalCardAtWorkstation({
          digitalCardId: cardBId,
          actorUserId: adminUserId,
          nfcUid: sharedUid,
          chipTechnology: "NTAG213",
        }),
      /already assigned/i
    );
  });

  it("distinguishes OPERATOR_ATTESTED manual fallback from AUTO_VERIFIED and rejects mismatched URLs", async () => {
    const {
      assignPhysicalCardAtWorkstation,
      recordManualEncodingAttestation,
      recordQrVerificationAtWorkstation,
    } = await import("@/services/celeyou-production/encoding.service");

    const physical = await assignPhysicalCardAtWorkstation({
      digitalCardId: cardAId,
      actorUserId: adminUserId,
      chipTechnology: "NTAG215",
    });

    await assert.rejects(
      () =>
        recordManualEncodingAttestation({
          physicalCardId: physical.id,
          actorUserId: adminUserId,
          attestedReadbackUrl: "https://www.celeventic.com/n/wrongtoken0000",
          externalToolUsed: "NXP TagWriter",
          confirmedTestedOnPhone: true,
        }),
      /does not match/i
    );

    const attested = await recordManualEncodingAttestation({
      physicalCardId: physical.id,
      actorUserId: adminUserId,
      attestedReadbackUrl: physical.nfcDestinationUrl,
      externalToolUsed: "NXP TagWriter (iOS)",
      confirmedTestedOnPhone: true,
      qrVerified: true,
      notes: "Tapped on iPhone 15 and Pixel 8 successfully",
    });

    assert.equal(attested.physicalCard.encodingStatus, "VERIFIED");
    assert.equal(attested.physicalCard.verificationStatus, "OPERATOR_ATTESTED");
    assert.notEqual(attested.physicalCard.verificationStatus, "AUTO_VERIFIED");
    assert.equal(attested.physicalCard.lifecycleStatus, "PRODUCED");
    assert.equal(attested.verification.verificationMethod, "OPERATOR_ATTESTED");

    const qrRes = await recordQrVerificationAtWorkstation({
      physicalCardId: physical.id,
      actorUserId: adminUserId,
      scannedUrl: `https://www.celeventic.com/c/${cardAPublicToken}`,
    });
    assert.equal(qrRes.matched, true);
  });

  it("enforces inspection-first reconciliation for uncertain WRITE_OUTCOME_UNKNOWN operations", async () => {
    const {
      assignPhysicalCardAtWorkstation,
      startEncodingOperation,
      reconcileEncodingOperation,
    } = await import("@/services/celeyou-production/encoding.service");
    const client = await db();

    const cardForSuccess = await assignPhysicalCardAtWorkstation({
      digitalCardId: cardBId,
      actorUserId: adminUserId,
      chipTechnology: "NTAG213",
    });

    const op1 = await startEncodingOperation({
      physicalCardId: cardForSuccess.id,
      operatorUserId: adminUserId,
      adapterType: "PCSC",
      operationType: "WRITE",
      chipTechnology: "NTAG213",
    });

    // Simulate network drop leaving operation in RECONCILIATION_REQUIRED
    await client.encodingOperation.update({
      where: { id: op1.id },
      data: { status: "RECONCILIATION_REQUIRED", errorCode: "WRITE_OUTCOME_UNKNOWN" },
    });

    // Duplicate concurrent write must be blocked while reconciliation/active op exists
    await client.encodingOperation.update({
      where: { id: op1.id },
      data: { status: "IN_PROGRESS" },
    });
    await assert.rejects(
      () =>
        startEncodingOperation({
          physicalCardId: cardForSuccess.id,
          operatorUserId: adminUserId,
          adapterType: "PCSC",
          operationType: "WRITE",
        }),
      /already active/i
    );

    await client.encodingOperation.update({
      where: { id: op1.id },
      data: { status: "RECONCILIATION_REQUIRED" },
    });

    // Mismatch case quarantines card cleanly
    const failedRec = await reconcileEncodingOperation({
      operationId: op1.id,
      actorUserId: adminUserId,
      observedTagState: "BLANK",
      observedNdefUrl: null,
      verificationSource: "OPERATOR_ATTESTED",
      notes: "Readback after reconnect showed blank chip",
      quarantineOnMismatch: true,
    });
    assert.equal(failedRec.outcome, "FAILED");
    const cardAfterFail = await client.physicalCard.findUnique({ where: { id: cardForSuccess.id } });
    assert.equal(cardAfterFail?.qualityStatus, "QUARANTINED");

    // Matching case promotes to VERIFIED + PRODUCED
    const card2 = await assignPhysicalCardAtWorkstation({
      digitalCardId: cardBId,
      actorUserId: adminUserId,
      chipTechnology: "NTAG213",
    });
    const op2 = await startEncodingOperation({
      physicalCardId: card2.id,
      operatorUserId: adminUserId,
      adapterType: "PCSC",
      operationType: "WRITE",
      chipTechnology: "NTAG213",
    });
    await client.encodingOperation.update({
      where: { id: op2.id },
      data: { status: "RECONCILIATION_REQUIRED" },
    });

    const okRec = await reconcileEncodingOperation({
      operationId: op2.id,
      actorUserId: adminUserId,
      observedTagState: "ENCODED_MATCHING",
      observedNdefUrl: card2.nfcDestinationUrl,
      verificationSource: "HARDWARE_READBACK",
      notes: "Card write completed before socket dropped; readback confirmed exact /n/ URL.",
    });
    assert.equal(okRec.outcome, "VERIFIED");
    const card2After = await client.physicalCard.findUnique({ where: { id: card2.id } });
    assert.equal(card2After?.encodingStatus, "VERIFIED");
    // Reconciliation is a human inspection: even when the caller asserts HARDWARE_READBACK it is attested, never auto-verified.
    assert.equal(card2After?.verificationStatus, "OPERATOR_ATTESTED");
    assert.equal(card2After?.lifecycleStatus, "PRODUCED");
  });
});
