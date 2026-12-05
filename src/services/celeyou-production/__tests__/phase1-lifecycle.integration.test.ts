import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-prod-phase1-");
process.env.DATABASE_URL = databaseUrl;

type Prisma = typeof import("@/lib/prisma")["prisma"];
let prisma: Prisma;

async function db() {
  if (!prisma) ({ prisma } = await import("@/lib/prisma"));
  return prisma;
}

describe("Phase 1 Integration: Physical Card Registry, /n/{token} Resolution & Account Lifecycle Safety", () => {
  let adminUserId: string;
  let customerUserId: string;
  let digitalCardId: string;
  let digitalCardSlug: string;
  let digitalPublicToken: string;

  before(async () => {
    const client = await db();
    const admin = await client.user.create({
      data: {
        email: `prod-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Production Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const customer = await client.user.create({
      data: {
        email: `cust-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Ama Mensah",
        username: `ama.mensah.${randomUUID().slice(0, 4)}`,
        role: "ORGANIZER",
        status: "ACTIVE",
      },
    });
    customerUserId = customer.id;

    const { claimCeleYouUsername } = await import("@/services/digital-business-card/username.service");
    await claimCeleYouUsername({
      userId: customerUserId,
      username: customer.username!,
      actorId: customerUserId,
    });

    digitalCardSlug = `ama-mensah-${randomUUID().slice(0, 6)}`;
    digitalPublicToken = `qr_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const card = await client.digitalBusinessCard.create({
      data: {
        userId: customerUserId,
        slug: digitalCardSlug,
        publicToken: digitalPublicToken,
        displayName: "Ama Mensah",
        title: "Founder",
        company: "Gold Coast Studio",
        isPublished: true,
        nfcEnabled: true,
        subscriptionStatus: "ACTIVE",
        subscriptionExpiresAt: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    digitalCardId = card.id;
  });

  after(async () => {
    if (prisma) await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("Scenario 15-17: username, design, and subscription renewal preserve physical card /n/{publicToken}", async () => {
    const { registerPhysicalCardForDigitalCard } = await import(
      "@/services/celeyou-production/registry.service"
    );
    const { resolveNfcDeviceTap } = await import("@/services/digital-business-card/nfc-device.service");
    const { claimCeleYouUsername } = await import("@/services/digital-business-card/username.service");

    const physical = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
    });

    const initialTap = await resolveNfcDeviceTap(physical.publicToken);
    assert.deepEqual(initialTap, { outcome: "open", slug: digitalCardSlug });

    // Customer changes username, design theme, and renews subscription
    await claimCeleYouUsername({
      userId: customerUserId,
      username: `ama.brand.${randomUUID().slice(0, 4)}`,
      actorId: customerUserId,
    });
    const client = await db();
    await client.digitalBusinessCard.update({
      where: { id: digitalCardId },
      data: {
        themeId: "royal-obsidian",
        subscriptionExpiresAt: new Date(Date.now() + 365 * 86_400_000),
      },
    });

    const afterTap = await resolveNfcDeviceTap(physical.publicToken);
    assert.deepEqual(afterTap, { outcome: "open", slug: digitalCardSlug });
  });

  it("Scenario 18 & 19: stolen card immediately blocks /n/{token}; replacement issues new token & preserves digital card", async () => {
    const {
      registerPhysicalCardForDigitalCard,
      applyPhysicalCardLifecycleAction,
    } = await import("@/services/celeyou-production/registry.service");
    const { resolveNfcDeviceTap } = await import("@/services/digital-business-card/nfc-device.service");

    const card1 = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
    });
    await applyPhysicalCardLifecycleAction({
      physicalCardId: card1.id,
      action: "stolen",
      actorUserId: adminUserId,
      reason: "Customer reported wallet stolen at airport",
    });

    const stolenTap = await resolveNfcDeviceTap(card1.publicToken);
    assert.deepEqual(stolenTap, { outcome: "lost" });

    const card2 = await registerPhysicalCardForDigitalCard({
      digitalCardId,
      actorUserId: adminUserId,
    });
    const replaced = await applyPhysicalCardLifecycleAction({
      physicalCardId: card2.id,
      action: "replace",
      actorUserId: adminUserId,
      reason: "Issuing replacement card for damaged antenna",
    });

    assert.equal(replaced.lifecycleStatus, "REPLACED");
    assert.ok(replaced.replacement);
    assert.notEqual(replaced.replacement.publicToken, card2.publicToken);
    assert.notEqual(replaced.replacement.publicToken, card1.publicToken);

    const oldTap = await resolveNfcDeviceTap(card2.publicToken);
    assert.deepEqual(oldTap, { outcome: "replaced" });

    const newTap = await resolveNfcDeviceTap(replaced.replacement.publicToken);
    assert.deepEqual(newTap, { outcome: "open", slug: digitalCardSlug });

    const client = await db();
    const digitalAfter = await client.digitalBusinessCard.findUnique({ where: { id: digitalCardId } });
    assert.equal(digitalAfter?.subscriptionStatus, "ACTIVE");
    assert.equal(digitalAfter?.deletedAt, null);
  });

  it("Scenario 20: failed account deletion due to dependent cards never invalidates username, QR, NFC, or ownership", async () => {
    const { adminService } = await import("@/services/admin/admin.service");
    const client = await db();

    const beforeUsername = await client.celeYouUsernameRecord.findFirst({
      where: { userId: customerUserId, kind: "ACTIVE" },
    });
    assert.ok(beforeUsername, "customer must have active username before deletion attempt");

    await assert.rejects(
      () => adminService.deleteUser(customerUserId, adminUserId),
      /cannot be deleted/i
    );

    const userStillExists = await client.user.findUnique({ where: { id: customerUserId } });
    assert.ok(userStillExists);

    const afterUsername = await client.celeYouUsernameRecord.findFirst({
      where: { userId: customerUserId, kind: "ACTIVE" },
    });
    assert.equal(afterUsername?.normalized, beforeUsername.normalized);
    assert.equal(afterUsername?.kind, "ACTIVE");

    const cardAfter = await client.digitalBusinessCard.findUnique({ where: { id: digitalCardId } });
    assert.equal(cardAfter?.userId, customerUserId);
    assert.equal(cardAfter?.publicToken, digitalPublicToken);

    const physicalCount = await client.physicalCard.count({ where: { customerUserId } });
    assert.ok(physicalCount >= 2);
  });

  it("Scenario 23: changing operator permissions in DB restricts role capabilities immediately", async () => {
    const { assignProductionRole } = await import("@/services/celeyou-production/overview.service");
    const { hasProductionPermission } = await import("@/lib/celeyou-production/permissions");
    const { Permission } = await import("@/lib/rbac/types");

    const client = await db();
    const operator = await client.user.create({
      data: {
        email: `op-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Shift Operator",
        role: "ADMIN",
        status: "ACTIVE",
      },
    });

    await assignProductionRole({
      targetUserId: operator.id,
      operationalRole: "AUDITOR",
      actorUserId: adminUserId,
    });

    const assignments = await client.productionRoleAssignment.findMany({
      where: { userId: operator.id, isActive: true },
    });
    assert.equal(
      hasProductionPermission(
        { userRole: operator.role, assignments },
        Permission.PRODUCTION_NFC_WRITE
      ),
      false
    );
    assert.equal(
      hasProductionPermission(
        { userRole: operator.role, assignments },
        Permission.PRODUCTION_AUDIT_VIEW
      ),
      true
    );
  });
});
