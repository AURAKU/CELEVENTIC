/**
 * An uploader who is not a verified guest is rejected. A photo that would
 * pass the size check but exceed the existing per-guest photo quota is
 * rejected too. Neither write stores an extra file.
 *
 * DATABASE_URL=file:/tmp/guest-photo-quota.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/memory/__tests__/guest-photo-quota.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/guest-photo-quota.db";
const UPLOAD_DIR = "/tmp/guest-photo-quota-uploads";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/guest-photo-quota.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db") ||
  DATABASE_URL.includes("ticket-wrong-event.db") ||
  DATABASE_URL.includes("ticket-second-gate.db")
) {
  throw new Error("Refusing to run against a shared database");
}

for (const key of [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
  "AWS_S3_BUCKET",
  "AWS_REGION",
  "AWS_DEFAULT_REGION",
]) {
  delete process.env[key];
}
process.env.UPLOAD_DIR = UPLOAD_DIR;
process.env.REDIS_URL = "";
rmSync(UPLOAD_DIR, { recursive: true, force: true });
for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", ["/tmp/ticket-wrong-event.db", `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `photo-quota-org-${stamp}`;
const holderPhone = `holder-${stamp}`;

/** 1x1 JPEG. Small enough to pass the existing image size quota. */
const photoBytes = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08,
  0x07, 0x07, 0x07, 0x09, 0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b, 0x0c, 0x19, 0x12,
  0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20, 0x24, 0x2e, 0x27, 0x20,
  0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29, 0x2c, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1f, 0x27,
  0x39, 0x3d, 0x38, 0x32, 0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x10,
  0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f, 0x00, 0xff, 0xd9,
]);

function storedFileCount(): number {
  try {
    const entries = readdirSync(UPLOAD_DIR, { recursive: true, withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).length;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw error;
  }
}

describe("guest photo upload permission and quota", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (prisma) {
      if (eventId) {
        await prisma.eventMemoryUpload.deleteMany({ where: { eventId } });
        await prisma.eventMemoryToken.deleteMany({ where: { eventId } });
        await prisma.eventMemorySettings.deleteMany({ where: { eventId } });
        await prisma.event.deleteMany({ where: { id: eventId } });
      }
      await prisma.user.deleteMany({ where: { id: organizerId } });
      await prisma.$disconnect();
    }
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  it("rejects an unverified uploader and a photo past the existing per-guest quota without storing either file", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { eventMemorySettingsService } = await import("@/services/memory/event-memory-settings.service");
    const { eventMemoryUploadService } = await import("@/services/memory/event-memory-upload.service");
    const { isAwsS3Ready } = await import("@/lib/uploads/aws-s3");
    const { POST } = await import("@/app/api/memories/upload/route");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("guest-photo-quota.db"), file);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(await isAwsS3Ready(), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Photo Host", role: "ORGANIZER", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `photo-quota-${stamp}`,
        title: "Photo Quota",
        eventType: "WEDDING",
        hostName: "Photo Host",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;

    await eventMemorySettingsService.getOrCreate(eventId);
    await eventMemorySettingsService.update(eventId, { guestOnlyMode: true });
    const settings = await eventMemorySettingsService.get(eventId);
    const quota = settings.maxPhotosPerGuest;
    assert.equal(settings.guestOnlyMode, true);
    assert.ok(quota >= 1);

    await prisma.eventMemoryUpload.createMany({
      data: Array.from({ length: quota }, () => ({
        eventId,
        uploaderPhone: holderPhone,
        uploaderName: "Listed guest",
        mediaType: "image",
        mediaUrl: "memory://existing",
        consentGiven: true,
        status: "APPROVED" as const,
      })),
    });
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId } }), quota);
    assert.equal(storedFileCount(), 0);

    const uploadToken = randomBytes(18).toString("base64url");
    await prisma.eventMemoryToken.create({
      data: { eventId, token: uploadToken, type: "UPLOAD" },
    });

    async function postPhoto(phone?: string) {
      const form = new FormData();
      form.set("token", uploadToken);
      form.set("consent", "true");
      form.set("uploaderName", "Album guest");
      if (phone) form.set("uploaderPhone", phone);
      form.set("file", new File([photoBytes], "photo.jpg", { type: "image/jpeg" }));
      const response = await POST(
        new Request("http://127.0.0.1/api/memories/upload", { method: "POST", body: form })
      );
      const body = (await response.json()) as { error?: string; success?: boolean; data?: unknown };
      return { status: response.status, error: body.error, success: body.success, data: body.data };
    }

    await assert.rejects(
      () =>
        eventMemoryUploadService.assertGuestUploadAllowed({
          eventId,
          uploaderName: "Album guest",
          mediaType: "image",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, "Guest verification required for uploads");
        return true;
      }
    );

    const unauthorized = await postPhoto();
    assert.equal(unauthorized.status, 400);
    assert.equal(unauthorized.error, "Guest verification required for uploads");
    assert.equal(unauthorized.success, undefined);
    assert.equal(unauthorized.data, undefined);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId } }), quota);
    assert.equal(storedFileCount(), 0);

    await assert.rejects(
      () =>
        eventMemoryUploadService.assertGuestUploadAllowed({
          eventId,
          uploaderName: "Album guest",
          uploaderPhone: holderPhone,
          mediaType: "image",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, `Photo limit reached (${quota} per guest)`);
        return true;
      }
    );

    const overflow = await postPhoto(holderPhone);
    assert.equal(overflow.status, 400);
    assert.equal(overflow.error, `Photo limit reached (${quota} per guest)`);
    assert.equal(overflow.success, undefined);
    assert.equal(overflow.data, undefined);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId } }), quota);
    assert.equal(
      await prisma.eventMemoryUpload.count({
        where: { eventId, uploaderPhone: holderPhone, mediaType: "image", status: { not: "REJECTED" } },
      }),
      quota
    );
    assert.equal(storedFileCount(), 0);
  });
});
