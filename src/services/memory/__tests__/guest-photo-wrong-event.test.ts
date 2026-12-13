/**
 * A guest verified for event A cannot upload a photograph onto event B.
 * The refusal happens before a file is stored. The same guest remains within
 * the existing per-guest photo quota on event A. An upload that omits guest
 * verification is still refused with the existing guest-verification error.
 *
 * DATABASE_URL=file:/tmp/guest-photo-wrong-event.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/memory/__tests__/guest-photo-wrong-event.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/guest-photo-wrong-event.db";
const UPLOAD_DIR = "/tmp/guest-photo-wrong-event-uploads";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/guest-photo-wrong-event.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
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

function tableNames(dbPath: string): string {
  if (!existsSync(dbPath)) return "";
  return execFileSync(
    "sqlite3",
    [dbPath, "SELECT name FROM sqlite_master WHERE type='table';"],
    { encoding: "utf8" }
  );
}

function hasDisposableTables(dbPath: string): boolean {
  const names = tableNames(dbPath);
  return [
    "events",
    "guests",
    "users",
    "event_memory_uploads",
    "event_memory_settings",
    "event_memory_tokens",
  ].every((name) => names.includes(name));
}

const sourceDb = hasDisposableTables("/tmp/guest-photo-quota.db")
  ? "/tmp/guest-photo-quota.db"
  : "/tmp/ticket-wrong-event.db";
if (!hasDisposableTables(sourceDb)) {
  throw new Error("Refusing to clone a database without events, guests, and memory upload tables");
}

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [sourceDb, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `photo-event-org-${stamp}`;
const holderPhone = `holder-${stamp}`;

function storedFiles(): string[] {
  if (!existsSync(UPLOAD_DIR)) return [];
  const files: string[] = [];
  const visit = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) files.push(full);
    }
  };
  visit(UPLOAD_DIR);
  return files;
}

describe("guest photo upload cannot cross events", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventAId = "";
  let eventBId = "";

  after(async () => {
    if (prisma) {
      const eventIds = [eventAId, eventBId].filter(Boolean);
      if (eventIds.length) {
        await prisma.eventMemoryUpload.deleteMany({ where: { eventId: { in: eventIds } } });
        await prisma.eventMemoryToken.deleteMany({ where: { eventId: { in: eventIds } } });
        await prisma.eventMemorySettings.deleteMany({ where: { eventId: { in: eventIds } } });
        await prisma.guest.deleteMany({ where: { eventId: { in: eventIds } } });
        await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
      }
      await prisma.user.deleteMany({ where: { id: organizerId } });
      await prisma.$disconnect();
    }
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  it("refuses a guest of event A who uploads a photograph to event B before any file is stored", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { eventMemorySettingsService } = await import("@/services/memory/event-memory-settings.service");
    const { eventMemoryUploadService } = await import("@/services/memory/event-memory-upload.service");
    const { isAwsS3Ready } = await import("@/lib/uploads/aws-s3");
    const { POST } = await import("@/app/api/memories/upload/route");
    const sharp = (await import("sharp")).default;
    prisma = client;
    const photoBytes = new Uint8Array(
      await sharp({
        create: { width: 16, height: 16, channels: 3, background: { r: 32, g: 64, b: 96 } },
      })
        .jpeg()
        .toBuffer()
    );

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("guest-photo-wrong-event.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);
    assert.equal(file.includes("guest-photo-quota.db"), false);
    assert.equal(await isAwsS3Ready(), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Photo Host", role: "ORGANIZER", updatedAt: now },
    });

    const eventA = await prisma.event.create({
      data: {
        slug: `photo-home-${stamp}`,
        title: "Photo Home",
        eventType: "WEDDING",
        hostName: "Photo Host",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    const eventB = await prisma.event.create({
      data: {
        slug: `photo-other-${stamp}`,
        title: "Photo Other",
        eventType: "WEDDING",
        hostName: "Photo Host",
        startDate: new Date("2027-07-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventAId = eventA.id;
    eventBId = eventB.id;

    await prisma.guest.create({
      data: {
        eventId: eventAId,
        name: "Album guest",
        phone: holderPhone,
      },
    });

    await eventMemorySettingsService.getOrCreate(eventAId);
    await eventMemorySettingsService.getOrCreate(eventBId);
    await eventMemorySettingsService.update(eventAId, { guestOnlyMode: true });
    await eventMemorySettingsService.update(eventBId, { guestOnlyMode: true });
    const settingsA = await eventMemorySettingsService.get(eventAId);
    const settingsB = await eventMemorySettingsService.get(eventBId);
    assert.equal(settingsA.guestOnlyMode, true);
    assert.equal(settingsB.guestOnlyMode, true);
    assert.equal(settingsA.maxPhotosPerGuest, 10);
    assert.equal(settingsB.maxPhotosPerGuest, 10);

    const tokenA = randomBytes(18).toString("base64url");
    const tokenB = randomBytes(18).toString("base64url");
    await prisma.eventMemoryToken.create({ data: { eventId: eventAId, token: tokenA, type: "UPLOAD" } });
    await prisma.eventMemoryToken.create({ data: { eventId: eventBId, token: tokenB, type: "UPLOAD" } });

    const beforeB = await prisma.eventMemoryUpload.count({ where: { eventId: eventBId } });
    assert.equal(beforeB, 0);
    assert.equal(storedFiles().length, 0);

    async function postPhoto(token: string, phone?: string) {
      const form = new FormData();
      form.set("token", token);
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

    const unverified = await postPhoto(tokenB);
    assert.equal(unverified.status, 400);
    assert.equal(unverified.error, "Guest verification required for uploads");
    assert.equal(unverified.success, undefined);
    assert.equal(unverified.data, undefined);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId: eventBId } }), beforeB);
    assert.equal(storedFiles().length, 0);

    await assert.rejects(
      () =>
        eventMemoryUploadService.assertGuestUploadAllowed({
          eventId: eventBId,
          uploaderName: "Album guest",
          uploaderPhone: holderPhone,
          mediaType: "image",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, "Guest is not verified for this event");
        return true;
      }
    );

    const crossed = await postPhoto(tokenB, holderPhone);
    assert.equal(crossed.status, 400);
    assert.equal(crossed.error, "Guest is not verified for this event");
    assert.equal(crossed.success, undefined);
    assert.equal(crossed.data, undefined);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId: eventBId } }), beforeB);
    assert.equal(
      storedFiles().some((stored) => stored.includes(eventBId)),
      false
    );
    assert.equal(storedFiles().length, 0);

    await eventMemoryUploadService.assertGuestUploadAllowed({
      eventId: eventAId,
      uploaderName: "Album guest",
      uploaderPhone: holderPhone,
      mediaType: "image",
    });

    const home = await postPhoto(tokenA, holderPhone);
    assert.equal(home.status, 201);
    assert.equal(home.success, true);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId: eventAId, mediaType: "image" } }), 1);
    assert.equal(await prisma.eventMemoryUpload.count({ where: { eventId: eventBId } }), beforeB);
    const homeFiles = storedFiles();
    assert.ok(homeFiles.length > 0);
    assert.equal(
      homeFiles.some((stored) => stored.includes(eventBId)),
      false
    );
    assert.ok(homeFiles.some((stored) => stored.includes(eventAId)));

    const still = await eventMemorySettingsService.get(eventAId);
    assert.equal(still.maxPhotosPerGuest, 10);
    const homePhotos = await prisma.eventMemoryUpload.count({
      where: { eventId: eventAId, mediaType: "image", status: { not: "REJECTED" } },
    });
    assert.ok(homePhotos < still.maxPhotosPerGuest);
    await eventMemoryUploadService.assertGuestUploadAllowed({
      eventId: eventAId,
      uploaderName: "Album guest",
      uploaderPhone: holderPhone,
      mediaType: "image",
    });
  });
});
