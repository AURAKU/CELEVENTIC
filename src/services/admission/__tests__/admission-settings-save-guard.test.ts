/**
 * The admission settings save route keeps the existing edit gate.
 * A door scanner with an active staff assignment is forbidden.
 * An organizer or admin who already has edit access may save.
 * The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/admission-settings-save.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/admission-settings-save-guard.test.ts
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { UserRole } from "@prisma/client";

const DB_MARK = "/tmp/admission-settings-save.db";
if (!process.env.DATABASE_URL?.includes(DB_MARK)) {
  throw new Error("Refusing to run the admission settings save guard outside /tmp/admission-settings-save.db");
}
if (process.env.DATABASE_URL.includes("integration-test.db") || process.env.DATABASE_URL.includes("production.db") || process.env.DATABASE_URL.includes("prisma/dev.db")) {
  throw new Error("Refusing to run the admission settings save guard against a shared database");
}
process.env.REDIS_URL = "";

const require = createRequire(import.meta.url);
const nextAuthNext = require("next-auth/next") as {
  getServerSession: (options?: unknown) => Promise<{ user?: { id?: string; role?: UserRole } } | null>;
};

let actorSession: { user: { id: string; role: UserRole } } | null = null;
nextAuthNext.getServerSession = async () => actorSession;

const run = randomUUID().slice(0, 8);
let eventId = "";
const userIds: string[] = [];

function saveRequest(body: Record<string, unknown>) {
  return new Request(`http://127.0.0.1/api/events/${eventId}/admission-settings`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("admission settings save gate", { concurrency: 1 }, () => {
  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    if (eventId) {
      await prisma.auditLog.deleteMany({ where: { entityId: eventId } }).catch(() => undefined);
      await prisma.event.delete({ where: { id: eventId } }).catch(() => undefined);
    }
    if (userIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } }).catch(() => undefined);
      await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
    }
    await prisma.$disconnect();
  });

  it("forbids a staff scanner and allows only an organizer or admin who already has edit access", async () => {
    const { getServerSession } = await import("next-auth");
    actorSession = { user: { id: "session-probe", role: "STAFF" } };
    const probed = await getServerSession();
    assert.equal(probed?.user?.id, "session-probe");
    actorSession = null;

    const { PUT } = await import("@/app/api/events/[id]/admission-settings/route");
    const { prisma } = await import("@/lib/prisma");
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("admission-settings-save.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const organizer = await prisma.user.create({
      data: { name: `Settings Organizer ${run}`, email: `settings-org-${run}@example.test`, role: "ORGANIZER" },
    });
    const scanner = await prisma.user.create({
      data: { name: `Settings Scanner ${run}`, email: `settings-scan-${run}@example.test`, role: "STAFF" },
    });
    const stranger = await prisma.user.create({
      data: { name: `Settings Stranger ${run}`, email: `settings-stranger-${run}@example.test`, role: "ORGANIZER" },
    });
    const admin = await prisma.user.create({
      data: { name: `Settings Admin ${run}`, email: `settings-admin-${run}@example.test`, role: "ADMIN" },
    });
    userIds.push(organizer.id, scanner.id, stranger.id, admin.id);

    const event = await prisma.event.create({
      data: {
        slug: `settings-save-${run}`,
        title: `Admission settings ${run}`,
        eventType: "WEDDING",
        hostName: "Settings Organizer",
        startDate: new Date("2026-12-20T18:00:00.000Z"),
        organizerId: organizer.id,
      },
    });
    eventId = event.id;
    await prisma.eventStaff.create({
      data: { eventId, userId: scanner.id, role: "scanner", isActive: true },
    });
    await prisma.eventAdmissionSettings.create({
      data: { eventId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
    });

    const before = await prisma.eventAdmissionSettings.findUniqueOrThrow({ where: { eventId } });

    actorSession = { user: { id: scanner.id, role: "STAFF" } };
    const scannerResponse = await PUT(saveRequest({ duplicatePolicy: "ALLOW", fastAdmissionMode: true }), {
      params: Promise.resolve({ id: eventId }),
    });
    const scannerBody = (await scannerResponse.json()) as { success?: boolean; error?: string };
    assert.equal(scannerResponse.status, 403, JSON.stringify(scannerBody));
    assert.equal(scannerBody.success, false);
    assert.equal(scannerBody.error, "You do not have permission to work this gate");

    actorSession = { user: { id: stranger.id, role: "ORGANIZER" } };
    const strangerResponse = await PUT(saveRequest({ duplicatePolicy: "ALLOW" }), {
      params: Promise.resolve({ id: eventId }),
    });
    const strangerBody = (await strangerResponse.json()) as { success?: boolean; error?: string };
    assert.equal(strangerResponse.status, 403, JSON.stringify(strangerBody));
    assert.equal(strangerBody.error, "You do not have permission to work this gate");

    const afterDeny = await prisma.eventAdmissionSettings.findUniqueOrThrow({ where: { eventId } });
    assert.equal(afterDeny.duplicatePolicy, "BLOCK");
    assert.equal(afterDeny.fastAdmissionMode, false);
    assert.equal(afterDeny.updatedAt.getTime(), before.updatedAt.getTime());

    actorSession = { user: { id: organizer.id, role: "ORGANIZER" } };
    const organizerResponse = await PUT(saveRequest({ passInstructions: "Organizer keeps the duplicate block." }), {
      params: Promise.resolve({ id: eventId }),
    });
    const organizerBody = (await organizerResponse.json()) as {
      success?: boolean;
      error?: string;
      data?: { duplicatePolicy?: string; passInstructions?: string | null };
    };
    assert.equal(organizerResponse.status, 200, JSON.stringify(organizerBody));
    assert.equal(organizerBody.success, true);
    assert.equal(organizerBody.data?.duplicatePolicy, "BLOCK");
    assert.equal(organizerBody.data?.passInstructions, "Organizer keeps the duplicate block.");

    actorSession = { user: { id: admin.id, role: "ADMIN" } };
    const adminResponse = await PUT(saveRequest({ passInstructions: "Admin keeps the duplicate block." }), {
      params: Promise.resolve({ id: eventId }),
    });
    const adminBody = (await adminResponse.json()) as {
      success?: boolean;
      error?: string;
      data?: { duplicatePolicy?: string; passInstructions?: string | null };
    };
    assert.equal(adminResponse.status, 200, JSON.stringify(adminBody));
    assert.equal(adminBody.success, true);
    assert.equal(adminBody.data?.duplicatePolicy, "BLOCK");
    assert.equal(adminBody.data?.passInstructions, "Admin keeps the duplicate block.");

    const saved = await prisma.eventAdmissionSettings.findUniqueOrThrow({ where: { eventId } });
    assert.equal(saved.duplicatePolicy, "BLOCK");
    assert.equal(saved.fastAdmissionMode, false);
    assert.equal(saved.passInstructions, "Admin keeps the duplicate block.");
  });
});
