import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-foundation.db. Never use prisma/integration-test.db.
 */

const DB_MARK = "/tmp/memorybook-foundation.db";
const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];

let prisma: Prisma;
let memoryBookService: Service;
const userIds: string[] = [];

async function load() {
  assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
  assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
  if (!prisma) {
    ({ memoryBookService } = await import("../service"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-foundation.db"));
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);
  }
}

async function makeUser(name: string) {
  const db = prisma;
  const user = await db.user.create({
    data: { name, email: `${name.replace(/\s+/g, "-").toLowerCase()}-${RUN}-${randomUUID().slice(0, 6)}@example.com` },
  });
  userIds.push(user.id);
  return user;
}

async function makeEvent(organizerId: string, eventType: "FUNERAL" | "WEDDING", endDate?: Date) {
  return prisma.event.create({
    data: {
      slug: `memorybook-${eventType.toLowerCase()}-${randomUUID().slice(0, 8)}`,
      title: `Memory ${eventType}`,
      eventType,
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: endDate ?? new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

describe("memory book service", () => {
  before(async () => {
    await load();
  });

  after(async () => {
    if (!prisma) return;
    await prisma.memoryBook.deleteMany({ where: { createdById: { in: userIds } } }).catch(() => undefined);
    await prisma.event.deleteMany({ where: { organizerId: { in: userIds } } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("refuses a non-funeral event and leaves invitations untouched", async () => {
    const organizer = await makeUser("Wedding Host");
    const event = await makeEvent(organizer.id, "WEDDING");
    const before = await prisma.memoryBook.count({ where: { eventId: event.id } });
    await assert.rejects(
      () => memoryBookService.create({ eventId: event.id, actorId: organizer.id, title: "Not a funeral" }),
      /funeral event/
    );
    assert.equal(await prisma.memoryBook.count({ where: { eventId: event.id } }), before);
  });

  it("publishes an immutable revision and keeps publicId stable", async () => {
    const organizer = await makeUser("Funeral Host");
    const event = await makeEvent(organizer.id, "FUNERAL");
    const invitation = await prisma.invitation.create({
      data: {
        eventId: event.id,
        name: "Family invitation",
        slug: `inv-${randomUUID().slice(0, 8)}`,
        uniqueLink: `link-${randomUUID().slice(0, 8)}`,
        message: "Please join us",
      },
    });
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "In loving memory",
      accessPolicy: { mode: "PUBLIC" },
      entitlements: { pageAllowance: 8, storageBytes: 1000, hostingPeriodDays: 365 },
    });
    assert.equal(created.view, "draft");
    assert.equal(created.document.pages.length, 5);
    assert.deepEqual(
      created.document.pages.map((page) => page.pageType),
      ["COVER", "DEDICATION", "BIOGRAPHY", "GALLERY", "CLOSING"]
    );
    assert.equal(created.document.pages.every((page) => page.blocksJson.length === 0), true);
    const publicId = created.publicId;

    const published = await memoryBookService.publish(publicId, { userId: organizer.id });
    assert.equal(published.view, "published");
    assert.equal(published.publicId, publicId);
    assert.equal(published.revisionNumber, 1);
    const first = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: created.id, immutable: true, number: 1 },
    });
    const frozen = JSON.stringify(first.snapshotJson);

    const edited = await memoryBookService.saveDocument(publicId, { userId: organizer.id }, {
      type: "autosave",
      document: { ...created.document, title: "Draft title after publish" },
    });
    assert.equal(edited.title, "Draft title after publish");
    assert.equal(edited.publicId, publicId);
    const stillFrozen = await prisma.memoryBookRevision.findUniqueOrThrow({ where: { id: first.id } });
    assert.equal(JSON.stringify(stillFrozen.snapshotJson), frozen);
    assert.equal(stillFrozen.immutable, true);

    const guest = await memoryBookService.getForViewer(publicId, {}, { view: "draft" });
    assert.equal(guest.view, "published");
    assert.equal(guest.title, "In loving memory");
    assert.equal(guest.history, null);

    const sameInvitation = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
    assert.equal(sameInvitation.message, "Please join us");
    assert.equal(sameInvitation.uniqueLink, invitation.uniqueLink);
    assert.equal(sameInvitation.status, "DRAFT");
  });

  it("undoes a draft without rewriting the published snapshot", async () => {
    const organizer = await makeUser("Undo Host");
    const event = await makeEvent(organizer.id, "FUNERAL");
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "First",
      accessPolicy: { mode: "FAMILY" },
    });
    await memoryBookService.publish(created.publicId, { userId: organizer.id });
    await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
      type: "autosave",
      document: { ...created.document, title: "Second" },
    });
    const undone = await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, { type: "undo" });
    assert.equal(undone.title, "First");
    const redone = await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, { type: "redo" });
    assert.equal(redone.title, "Second");
    const published = await memoryBookService.getForViewer(created.publicId, { userId: organizer.id }, { view: "published" });
    assert.equal(published.title, "First");
  });

  it("keeps contributions out of the published snapshot until approval", async () => {
    const organizer = await makeUser("Tribute Host");
    const event = await makeEvent(organizer.id, "FUNERAL");
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Tributes",
      accessPolicy: { mode: "PUBLIC" },
    });
    await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
      type: "submitContribution",
      email: "cousin@example.com",
      kind: "TEXT",
      payload: { text: "She taught mathematics." },
    });
    const first = await memoryBookService.publish(created.publicId, { userId: organizer.id });
    assert.equal(first.contributions.length, 0);
    const pending = await prisma.memoryBookContribution.findFirstOrThrow({ where: { bookId: created.id } });
    assert.equal(pending.status, "PENDING");
    await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
      type: "reviewContribution",
      contributionId: pending.id,
      status: "APPROVED",
    });
    const firstRow = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: created.id, number: 1, immutable: true },
    });
    const frozen = JSON.stringify(firstRow.snapshotJson);
    const second = await memoryBookService.publish(created.publicId, { userId: organizer.id });
    assert.equal(second.revisionNumber, 2);
    assert.equal(second.contributions.length, 1);
    assert.equal(second.contributions[0]?.status, "APPROVED");
    const stillFirst = await prisma.memoryBookRevision.findUniqueOrThrow({ where: { id: firstRow.id } });
    assert.equal(JSON.stringify(stillFirst.snapshotJson), frozen);
    assert.equal(second.publicId, created.publicId);
  });

  it("enforces family, admission, password, and public access on the server", async () => {
    const organizer = await makeUser("Access Host");
    const familyUser = await makeUser("Family Member");
    const guestUser = await makeUser("Admitted Guest");
    const stranger = await makeUser("Stranger");
    const event = await makeEvent(organizer.id, "FUNERAL");
    await prisma.funeralFamilyMember.create({ data: { eventId: event.id, userId: familyUser.id } });
    const invitation = await prisma.invitation.create({
      data: {
        eventId: event.id,
        name: "Guest invitation",
        slug: `guest-${randomUUID().slice(0, 8)}`,
        uniqueLink: `guest-link-${randomUUID().slice(0, 8)}`,
        admissionState: "ADMITTED",
      },
    });
    await prisma.guest.create({
      data: { eventId: event.id, invitationId: invitation.id, userId: guestUser.id, name: "Admitted Guest" },
    });

    const familyBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Family book",
      accessPolicy: { mode: "FAMILY" },
    });
    await memoryBookService.publish(familyBook.publicId, { userId: organizer.id });
    assert.equal((await memoryBookService.checkAccess(familyBook.publicId, { userId: familyUser.id }, "media")).allowed, true);
    assert.equal((await memoryBookService.checkAccess(familyBook.publicId, { userId: stranger.id }, "json")).code, "FAMILY");

    const publicBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Public book",
      accessPolicy: { mode: "PUBLIC" },
    });
    await memoryBookService.publish(publicBook.publicId, { userId: organizer.id });
    const publicDecision = await memoryBookService.checkAccess(publicBook.publicId, {}, "download");
    assert.equal(publicDecision.allowed, true);
    assert.equal(publicDecision.requiresAdmission, false);
    assert.equal(publicDecision.requiresRegistration, false);

    const admissionBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Admission book",
      accessPolicy: { mode: "ADMISSION" },
    });
    await memoryBookService.publish(admissionBook.publicId, { userId: organizer.id });
    assert.equal((await memoryBookService.checkAccess(admissionBook.publicId, { userId: guestUser.id }, "download")).allowed, true);
    const denied = await memoryBookService.checkAccess(admissionBook.publicId, { userId: stranger.id }, "download");
    assert.equal(denied.allowed, false);
    assert.equal(denied.requiresAdmission, true);
    await assert.rejects(
      () => memoryBookService.enqueueExport(admissionBook.publicId, { userId: stranger.id }, { profile: "DIGITAL" }),
      /Admission required/
    );
    assert.equal(await prisma.memoryBookExportJob.count({ where: { bookId: admissionBook.id } }), 0);

    const passwordBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Password book",
      accessPolicy: { mode: "PASSWORD", password: "quiet-room" },
    });
    await memoryBookService.publish(passwordBook.publicId, { userId: organizer.id });
    const opened = await memoryBookService.getForViewer(passwordBook.publicId, { password: "quiet-room" }, { purpose: "media" });
    assert.equal(opened.view, "published");
    assert.equal(JSON.stringify(opened).includes("quiet-room"), false);
    assert.equal(opened.access.hasPassword, true);
  });

  it("enforces configurable page and storage allowances and hashes export tokens", async () => {
    const organizer = await makeUser("Allowance Host");
    const event = await makeEvent(organizer.id, "FUNERAL");
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      title: "Allowance",
      accessPolicy: { mode: "PUBLIC" },
      entitlements: { pageAllowance: 5, storageBytes: 100, hostingPeriodDays: 30 },
    });
    await assert.rejects(
      () =>
        memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
          type: "createPage",
          pageType: "CUSTOM",
        }),
      /Page allowance exceeded/
    );
    assert.equal((await memoryBookService.getForViewer(created.publicId, { userId: organizer.id })).document.pages.length, 5);

    await memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
      type: "registerMedia",
      kind: "IMAGE",
      storageKey: "uploads/memory/portrait.jpg",
      caption: "Portrait",
      attribution: "Family",
      byteSize: 60,
    });
    await assert.rejects(
      () =>
        memoryBookService.saveDocument(created.publicId, { userId: organizer.id }, {
          type: "registerMedia",
          kind: "AUDIO",
          storageKey: "uploads/memory/hymn.mp3",
          byteSize: 50,
        }),
      /Storage allowance exceeded/
    );
    await memoryBookService.publish(created.publicId, { userId: organizer.id });
    await prisma.memoryBookMedia.updateMany({
      where: { bookId: created.id },
      data: { caption: "Changed after publish" },
    });
    const published = await memoryBookService.getForViewer(created.publicId, {});
    assert.equal(published.media[0]?.caption, "Portrait");
    const { memoryBookExports } = await import("../../memorybook-export/store");
    assert.ok(memoryBookExports.getPublished(created.publicId));
    memoryBookExports.forget(created.publicId);
    assert.equal(memoryBookExports.getPublished(created.publicId), null);
    assert.equal(await memoryBookService.rehydrateExportMirror(created.publicId), true);
    assert.equal(
      memoryBookExports.getPublished(created.publicId)?.book.publishedRevisionId,
      published.publishedRevisionId
    );
    const { persistReadyExport, readStoredExport } = await import("../stored-export");
    const ran = await memoryBookExports.queueAndRun({
      publicId: created.publicId,
      profile: "DIGITAL",
      actor: { organizerAuthorized: true },
    });
    assert.equal(ran.status, "READY");
    assert.equal(typeof ran.downloadToken, "string");
    assert.equal(await persistReadyExport(ran.id), true);
    memoryBookExports.forgetJob(ran.id);
    const stored = await readStoredExport({ jobId: ran.id, token: ran.downloadToken ?? null });
    assert.ok(stored);
    assert.equal(String.fromCharCode(...stored.bytes.subarray(0, 5)), "%PDF-");
    await assert.rejects(() => readStoredExport({ jobId: ran.id, token: "not-the-token" }), /token/i);
    const exported = await memoryBookService.enqueueExport(created.publicId, {}, { profile: "PRINT", orientation: "PORTRAIT" });
    const job = await prisma.memoryBookExportJob.findUniqueOrThrow({ where: { id: exported.jobId } });
    assert.equal(job.status, "READY");
    assert.equal(exported.status, "READY");
    assert.equal(job.downloadTokenHash?.includes(exported.downloadToken), false);
    assert.notEqual(job.downloadTokenHash, exported.downloadToken);
    const rendered = await readStoredExport({ jobId: exported.jobId, token: exported.downloadToken });
    assert.ok(rendered);
    assert.equal(String.fromCharCode(...rendered.bytes.subarray(0, 5)), "%PDF-");
    await assert.rejects(() => readStoredExport({ jobId: exported.jobId, token: "not-the-token" }), /token/i);
  });
});
