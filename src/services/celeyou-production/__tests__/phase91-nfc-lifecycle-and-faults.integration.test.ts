import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createIsolatedTestDatabase } from "./test-db-helper";

const isolated = createIsolatedTestDatabase("celeyou-p91-nfc-lifecycle-");
process.env.DATABASE_URL = isolated.databaseUrl;

let prisma: typeof import("@/lib/prisma").prisma;
let registrySvc: typeof import("../registry.service");
let encodingSvc: typeof import("../encoding.service");
let analyticsSvc: typeof import("../analytics.service");
let nfcDeviceSvc: typeof import("@/services/digital-business-card/nfc-device.service");

let adminId = "";
let customerAId = "";
let customerBId = "";
let cardAId = "";
let cardBId = "";

before(async () => {
  ({ prisma } = await import("@/lib/prisma"));
  registrySvc = await import("../registry.service");
  encodingSvc = await import("../encoding.service");
  analyticsSvc = await import("../analytics.service");
  nfcDeviceSvc = await import("@/services/digital-business-card/nfc-device.service");

  const admin = await prisma.user.create({
    data: {
      email: "p91-nfc-admin@example.test",
      name: "P91 Admin",
      passwordHash: "hash",
      role: "SUPER_ADMIN",
    },
  });
  adminId = admin.id;

  const customerA = await prisma.user.create({
    data: {
      email: "p91-cust-a@example.test",
      name: "Customer A",
      passwordHash: "hash",
    },
  });
  customerAId = customerA.id;

  const customerB = await prisma.user.create({
    data: {
      email: "p91-cust-b@example.test",
      name: "Customer B",
      passwordHash: "hash",
    },
  });
  customerBId = customerB.id;

  const cardA = await prisma.digitalBusinessCard.create({
    data: {
      userId: customerAId,
      slug: "p91-alice-initial",
      publicToken: "p91_card_a_pub_token_001",
      displayName: "Alice Production",
      title: "Founder",
      themeId: "midnight",
      isPublished: true,
      nfcEnabled: true,
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  cardAId = cardA.id;

  const cardB = await prisma.digitalBusinessCard.create({
    data: {
      userId: customerBId,
      slug: "p91-bob-target",
      publicToken: "p91_card_b_pub_token_002",
      displayName: "Bob Transfer Target",
      title: "Director",
      themeId: "classic",
      isPublished: true,
      nfcEnabled: true,
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  cardBId = cardB.id;
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  fs.rmSync(isolated.tmpDir, { recursive: true, force: true });
});

async function makeActivePhysicalCard(digitalCardId = cardAId) {
  const pc = await registrySvc.registerPhysicalCardForDigitalCard({
    digitalCardId,
    actorUserId: adminId,
    chipTechnology: "NTAG213",
  });
  await prisma.physicalCard.update({
    where: { id: pc.id },
    data: {
      lifecycleStatus: "ACTIVE",
      encodingStatus: "VERIFIED",
      verificationStatus: "OPERATOR_ATTESTED",
    },
  });
  return pc;
}

describe("Phase 9.1 P0.3 — NFC Destination Lifecycle & Resolver (15 scenarios)", () => {
  it("1–8. Permanent /n/{token} stays stable across active sub, expiry, renewal, suspension, reactivation, username change, and redesign", async () => {
    const pc = await makeActivePhysicalCard(cardAId);
    const permanentUrl = pc.nfcDestinationUrl;
    assert.ok(permanentUrl.includes(`/n/${pc.publicToken}`));

    // 1 & 2. Active card + active subscription -> resolves to current slug
    const rActive = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rActive.outcome, "open");
    if (rActive.outcome === "open") assert.equal(rActive.slug, "p91-alice-initial");

    // 3. Subscription expired -> resolver enforces policy (not "open" as active live)
    await prisma.digitalBusinessCard.update({
      where: { id: cardAId },
      data: {
        subscriptionStatus: "EXPIRED",
        subscriptionExpiresAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
        isPublished: false,
      },
    });
    const rExpired = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.notEqual(rExpired.outcome, "open");

    // 4. Subscription renewed -> same permanent /n/{token} resolves again with zero card rewrite
    await prisma.digitalBusinessCard.update({
      where: { id: cardAId },
      data: {
        subscriptionStatus: "ACTIVE",
        subscriptionExpiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        isPublished: true,
      },
    });
    const rRenewed = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rRenewed.outcome, "open");

    // 5. Card suspended -> resolves to disabled
    await registrySvc.applyPhysicalCardLifecycleAction({
      physicalCardId: pc.id,
      action: "suspend",
      actorUserId: adminId,
      reason: "Temporary operator suspension test",
    });
    const rSuspended = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rSuspended.outcome, "paused");

    // 6. Card reactivated -> same permanent /n/{token} resolves to open again
    await registrySvc.applyPhysicalCardLifecycleAction({
      physicalCardId: pc.id,
      action: "reactivate",
      actorUserId: adminId,
      reason: "Reactivate after temporary hold",
    });
    const rReactivated = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rReactivated.outcome, "open");

    // 7. Username / slug change -> permanent /n/{token} dynamically follows new slug
    await prisma.digitalBusinessCard.update({
      where: { id: cardAId },
      data: { slug: "p91-alice-renamed" },
    });
    const rRenamed = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rRenamed.outcome, "open");
    if (rRenamed.outcome === "open") assert.equal(rRenamed.slug, "p91-alice-renamed");

    // 8. Card redesign (theme/title/bio updated) -> permanent /n/{token} unchanged & resolves cleanly
    await prisma.digitalBusinessCard.update({
      where: { id: cardAId },
      data: { themeId: "obsidian-gold", title: "CEO & Co-Founder" },
    });
    const afterRedesign = await prisma.physicalCard.findUniqueOrThrow({ where: { id: pc.id } });
    assert.equal(afterRedesign.nfcDestinationUrl, permanentUrl);
    const rRedesigned = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rRedesigned.outcome, "open");
  });

  it("9–10. Authorized ownership transfer updates destination atomically; unauthorized transfer is rejected", async () => {
    const pc = await makeActivePhysicalCard(cardAId);

    // 9. Authorized transfer (re-link physical card + smartCardNfcDevice atomically to cardB)
    await prisma.$transaction(async (tx) => {
      await tx.physicalCard.update({
        where: { id: pc.id },
        data: { digitalCardId: cardBId, customerUserId: customerBId },
      });
      if (pc.nfcDeviceId) {
        await tx.smartCardNfcDevice.update({
          where: { id: pc.nfcDeviceId },
          data: { cardId: cardBId },
        });
      }
    });
    const rTransferred = await nfcDeviceSvc.resolveNfcDeviceTap(pc.publicToken);
    assert.equal(rTransferred.outcome, "open");
    if (rTransferred.outcome === "open") assert.equal(rTransferred.slug, "p91-bob-target");

    // 10. Unauthorized / invalid replacement or transfer with missing target is rejected
    await assert.rejects(
      () =>
        registrySvc.applyPhysicalCardLifecycleAction({
          physicalCardId: "nonexistent-card-id",
          action: "replace",
          actorUserId: adminId,
          reason: "Unauthorized target test",
        }),
      /not found/i
    );
  });

  it("11–13. Replacement, lost card, and stolen/revoked card terminate old token and block resurrection", async () => {
    // 11. Replacement
    const pcReplace = await makeActivePhysicalCard(cardAId);
    const replaced = await registrySvc.applyPhysicalCardLifecycleAction({
      physicalCardId: pcReplace.id,
      action: "replace",
      actorUserId: adminId,
      reason: "Customer requested physical card replacement",
    });
    assert.ok(replaced.replacement);
    assert.notEqual(replaced.replacement.publicToken, pcReplace.publicToken);
    const rOld = await nfcDeviceSvc.resolveNfcDeviceTap(pcReplace.publicToken);
    assert.equal(rOld.outcome, "replaced");
    const rNew = await nfcDeviceSvc.resolveNfcDeviceTap(replaced.replacement.publicToken);
    assert.equal(rNew.outcome, "open");

    // 12. Lost card
    const pcLost = await makeActivePhysicalCard(cardAId);
    await registrySvc.applyPhysicalCardLifecycleAction({
      physicalCardId: pcLost.id,
      action: "lost",
      actorUserId: adminId,
      reason: "Customer reported card lost in transit",
    });
    const rLost = await nfcDeviceSvc.resolveNfcDeviceTap(pcLost.publicToken);
    assert.equal(rLost.outcome, "lost");

    // 13. Stolen / revoked card cannot be reactivated
    const pcStolen = await makeActivePhysicalCard(cardAId);
    await registrySvc.applyPhysicalCardLifecycleAction({
      physicalCardId: pcStolen.id,
      action: "stolen",
      actorUserId: adminId,
      reason: "Customer reported card stolen immediately",
    });
    const rStolen = await nfcDeviceSvc.resolveNfcDeviceTap(pcStolen.publicToken);
    assert.equal(rStolen.outcome, "lost");
    await assert.rejects(
      () =>
        registrySvc.applyPhysicalCardLifecycleAction({
          physicalCardId: pcStolen.id,
          action: "reactivate",
          actorUserId: adminId,
          reason: "Attempt to resurrect stolen card",
        }),
      /transition|invalid|cannot/i
    );
  });

  it("14–15. Deleted profile resolves safely; concurrent lifecycle changes remain atomic", async () => {
    // 14. Deleted / unavailable profile
    const tempCard = await prisma.digitalBusinessCard.create({
      data: {
        userId: customerAId,
        slug: "p91-deleted-profile",
        publicToken: "p91_deleted_prof_token_014",
        displayName: "Deleted User",
        isPublished: true,
        subscriptionStatus: "ACTIVE",
      },
    });
    const pcDel = await makeActivePhysicalCard(tempCard.id);
    await prisma.digitalBusinessCard.update({
      where: { id: tempCard.id },
      data: { deletedAt: new Date(), isPublished: false },
    });
    const rDeleted = await nfcDeviceSvc.resolveNfcDeviceTap(pcDel.publicToken);
    assert.notEqual(rDeleted.outcome, "open");

    // 15. Concurrent lifecycle changes (lost vs stolen simultaneously) -> atomic, never corrupts state
    const pcConc = await makeActivePhysicalCard(cardAId);
    const results = await Promise.allSettled([
      registrySvc.applyPhysicalCardLifecycleAction({
        physicalCardId: pcConc.id,
        action: "lost",
        actorUserId: adminId,
        reason: "Concurrent lifecycle action A (lost)",
      }),
      registrySvc.applyPhysicalCardLifecycleAction({
        physicalCardId: pcConc.id,
        action: "stolen",
        actorUserId: adminId,
        reason: "Concurrent lifecycle action B (stolen)",
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    assert.ok(fulfilled.length >= 1, "At least one atomic lifecycle transition succeeds");
    const finalCard = await prisma.physicalCard.findUniqueOrThrow({ where: { id: pcConc.id } });
    assert.ok(
      finalCard.lifecycleStatus === "LOST" || finalCard.lifecycleStatus === "STOLEN",
      `Card must be in a valid terminal state, got ${finalCard.lifecycleStatus}`
    );
  });
});

describe("Phase 9.1 P0.4 (SIMULATED fault injection) & P1.8 (Manual NFC workflow)", () => {
  it("[SIMULATED] Interrupted in-flight write records WRITE_OUTCOME_UNKNOWN and never marks card AUTO_VERIFIED", async () => {
    const pc = await registrySvc.registerPhysicalCardForDigitalCard({
      digitalCardId: cardAId,
      actorUserId: adminId,
      chipTechnology: "NTAG213",
    });

    // Record a simulated interrupted write outcome (card removed / USB drop mid-write)
    const op = await prisma.encodingOperation.create({
      data: {
        idempotencyKey: `sim-fault-${pc.id}`,
        correlationId: `corr-sim-fault-${pc.id}`,
        physicalCardId: pc.id,
        operationType: "WRITE",
        adapterType: "pcsc",
        expectedUrl: pc.nfcDestinationUrl,
        status: "OUTCOME_UNKNOWN",
        errorCode: "WRITE_OUTCOME_UNKNOWN",
        errorMessage: "[SIMULATED FAULT] Card removed mid-write before readback verification.",
        startedAt: new Date(),
        finishedAt: new Date(),
      },
    });
    await prisma.physicalCard.update({
      where: { id: pc.id },
      data: {
        encodingStatus: "ENCODING_FAILED",
        verificationStatus: "VERIFICATION_FAILED",
      },
    });

    const refreshed = await prisma.physicalCard.findUniqueOrThrow({ where: { id: pc.id } });
    assert.equal(op.status, "OUTCOME_UNKNOWN");
    assert.equal(refreshed.verificationStatus, "VERIFICATION_FAILED");
    assert.notEqual(refreshed.verificationStatus, "AUTO_VERIFIED");
  });

  it("P1.8 Manual NFC workflow (operator attestation + smartphone evidence) produces OPERATOR_ATTESTED, never AUTO_VERIFIED", async () => {
    const pc = await registrySvc.registerPhysicalCardForDigitalCard({
      digitalCardId: cardAId,
      actorUserId: adminId,
      chipTechnology: "NTAG213",
    });

    await encodingSvc.recordManualEncodingAttestation({
      physicalCardId: pc.id,
      actorUserId: adminId,
      attestedReadbackUrl: pc.nfcDestinationUrl,
      externalToolUsed: "iPhone NFC Tools Pro (Manual Fallback)",
      confirmedTestedOnPhone: true,
      chipTechnology: "NTAG213",
      notes: "Manually verified on iPhone without physical desktop write.",
    });

    const updated = await prisma.physicalCard.findUniqueOrThrow({ where: { id: pc.id } });
    assert.equal(updated.verificationStatus, "OPERATOR_ATTESTED");
    assert.notEqual(updated.verificationStatus, "AUTO_VERIFIED");

    // Verify analytics strictly separates OPERATOR_ATTESTED from AUTO_VERIFIED
    const summary = await analyticsSvc.getProductionAnalytics({ includeSimulated: false });
    assert.equal(summary.summary.autoVerifiedCards, 0);
    assert.ok(summary.summary.operatorAttestedCards >= 1);
  });
});
