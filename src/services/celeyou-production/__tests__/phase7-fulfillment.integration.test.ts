import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase7-");
process.env.DATABASE_URL = databaseUrl;

describe("Phase 7 Integration: Packaging, Dispatch, Warranty, Replacements & Optional Tracking", () => {
  let adminUserId: string;
  let digitalCardId: string;
  let cardId: string;
  let trackerCardId: string;

  before(async () => {
    const { prisma } = await import("@/lib/prisma");
    const { registerPhysicalCardForDigitalCard } = await import("../registry.service");
    const { ensureProductionHubBaselineDefaults } = await import("../seed-defaults.service");
    await ensureProductionHubBaselineDefaults();

    const admin = await prisma.user.create({
      data: {
        email: `p7-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Phase7 Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const dc = await prisma.digitalBusinessCard.create({
      data: {
        userId: adminUserId,
        slug: `p7-user-${randomUUID().slice(0, 6)}`,
        displayName: "Nana Ama Osei",
        subscriptionStatus: "ACTIVE",
      },
    });
    digitalCardId = dc.id;

    const standardSku = await prisma.productSku.findUniqueOrThrow({
      where: { skuCode: "CY-CARD-PVC-MATTE-BLK" },
    });
    const trackSku = await prisma.productSku.findUniqueOrThrow({
      where: { skuCode: "CY-CARD-TRACK-PRO" },
    });

    const card = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      skuId: standardSku.id,
      actorUserId: adminUserId,
    });
    cardId = card.id;

    const trackCard = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      skuId: trackSku.id,
      actorUserId: adminUserId,
    });
    trackerCardId = trackCard.id;
  });

  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("blocks unverified/non-QC-passed packaging and executes full package -> dispatch -> delivered activation", async () => {
    const { prisma } = await import("@/lib/prisma");
    const {
      dispatchPackage,
      markDispatchDelivered,
      packageCardForDispatch,
    } = await import("../fulfillment.service");

    // Blocked while QC/verification pending
    await assert.rejects(() =>
      packageCardForDispatch({
        physicalCardId: cardId,
        recipientName: "Nana Ama Osei",
        destinationAddress: "14 Independence Ave, Accra",
        actorUserId: adminUserId,
      })
    );

    // Verify & pass QC
    await prisma.physicalCard.update({
      where: { id: cardId },
      data: {
        encodingStatus: "VERIFIED",
        verificationStatus: "AUTO_VERIFIED",
        qualityStatus: "PASSED",
        lifecycleStatus: "PRODUCED",
      },
    });

    const pkg = await packageCardForDispatch({
      physicalCardId: cardId,
      recipientName: "Nana Ama Osei",
      destinationAddress: "14 Independence Ave, Accra",
      actorUserId: adminUserId,
    });
    assert.equal(pkg.status, "PACKAGED");

    const dispatched = await dispatchPackage({
      dispatchId: pkg.id,
      carrier: "DHL Express",
      trackingNumber: "DHL-991122",
      actorUserId: adminUserId,
    });
    assert.equal(dispatched.status, "DISPATCHED");

    const delivered = await markDispatchDelivered({
      dispatchId: pkg.id,
      actorUserId: adminUserId,
    });
    assert.equal(delivered.status, "DELIVERED");

    const activatedCard = await prisma.physicalCard.findUniqueOrThrow({ where: { id: cardId } });
    assert.equal(activatedCard.lifecycleStatus, "ACTIVE");
  });

  it("revokes lost card immediately on claim open and issues new-token replacement preserving digital card", async () => {
    const { prisma } = await import("@/lib/prisma");
    const {
      openWarrantyOrReturnClaim,
      resolveWarrantyClaimWithReplacement,
    } = await import("../fulfillment.service");

    const orig = await prisma.physicalCard.findUniqueOrThrow({ where: { id: cardId } });
    const claim = await openWarrantyOrReturnClaim({
      physicalCardId: cardId,
      claimType: "LOST",
      reason: "Customer lost card in airport lounge",
      actorUserId: adminUserId,
    });
    assert.equal(claim.claimType, "LOST");

    const revokedCard = await prisma.physicalCard.findUniqueOrThrow({ where: { id: cardId } });
    assert.equal(revokedCard.lifecycleStatus, "LOST");

    const resolved = await resolveWarrantyClaimWithReplacement({
      claimId: claim.id,
      resolution: "APPROVE_REPLACE",
      resolutionNotes: "Approved warranty replacement shipment",
      actorUserId: adminUserId,
    });
    assert.equal(resolved.status, "REPLACED");
    assert.ok(resolved.replacementCard);
    assert.notEqual(resolved.replacementCard!.publicToken, orig.publicToken);

    // Customer's digital card & subscription remain intact
    const dc = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: digitalCardId } });
    assert.equal(dc.subscriptionStatus, "ACTIVE");
    assert.equal(dc.deletedAt, null);
  });

  it("enforces Apple/Google separation & NFC independence for optional tracking cards (§20)", async () => {
    const { provisionTrackerForPhysicalCard } = await import("../tracker.service");

    // Standard PVC card rejects tracker provisioning
    await assert.rejects(
      () =>
        provisionTrackerForPhysicalCard({
          physicalCardId: cardId,
          trackerManufacturer: "Partner",
          trackerModel: "T1",
          ecosystem: "APPLE_FIND_MY",
          nfcIndependentConfirmed: true,
          actorUserId: adminUserId,
        }),
      (e: { code?: string }) => e.code === "CARD_UNSUPPORTED"
    );

    // Dual ecosystem blocked without certification evidence
    await assert.rejects(() =>
      provisionTrackerForPhysicalCard({
        physicalCardId: trackerCardId,
        trackerManufacturer: "Partner",
        trackerModel: "DualTag",
        ecosystem: "DUAL_VERIFIED",
        certificationEvidence: null,
        nfcIndependentConfirmed: true,
        actorUserId: adminUserId,
      })
    );

    // Valid Apple Find My provisioning succeeds independently of NFC
    const provisioned = await provisionTrackerForPhysicalCard({
      physicalCardId: trackerCardId,
      trackerManufacturer: "Partner",
      trackerModel: "CY-Track-Apple",
      ecosystem: "APPLE_FIND_MY",
      certificationEvidence: "MFi-FMN-2026-CERT",
      nfcIndependentConfirmed: true,
      actorUserId: adminUserId,
    });
    assert.equal(provisioned.ecosystem, "APPLE_FIND_MY");
    assert.equal(provisioned.nfcIndependentConfirmed, true);
  });
});
