import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-rejected-tribute.db. Never use prisma/dev.db,
 * prisma/integration-test.db, or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-rejected-tribute.db";
const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];
type ErrorResponse = (typeof import("../../../app/api/funeral-memorybook/respond"))["memoryBookErrorResponse"];
type PublicBook = (typeof import("../public-reader"))["toPublicReaderBook"];

let prisma: Prisma;
let memoryBookService: Service;
let memoryBookErrorResponse: ErrorResponse;
let toPublicReaderBook: PublicBook;
const userIds: string[] = [];

async function load() {
  assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
  assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("prisma/dev.db"), false);
  if (!prisma) {
    ({ memoryBookErrorResponse } = await import("../../../app/api/funeral-memorybook/respond"));
    ({ memoryBookService, toPublicReaderBook } = await import("../index"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-rejected-tribute.db"));
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("dev.db"), false);
  }
}

async function makeUser(name: string) {
  const user = await prisma.user.create({
    data: {
      name,
      role: "ORGANIZER",
      email: `${name.replace(/\s+/g, "-").toLowerCase()}-${RUN}-${randomUUID().slice(0, 6)}@example.com`,
    },
  });
  userIds.push(user.id);
  return user;
}

async function makeEvent(organizerId: string) {
  return prisma.event.create({
    data: {
      slug: `memorybook-rejected-${randomUUID().slice(0, 8)}`,
      title: "Memory tribute",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

describe("rejected tribute public read", () => {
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

  it("keeps a rejected tribute out of the public reader and the PDF, and keeps an unpublished draft off the reader", async () => {
    const organizer = await makeUser("Tribute Host");
    const event = await makeEvent(organizer.id);
    const email = `public-tribute-${RUN}@example.com`;
    const kept = `Kept remembrance line ${RUN}`;
    const rejected = `Rejected secret line ${RUN}`;
    const draftTitle = `Unpublished draft ${RUN}`;
    const viewer = { userId: organizer.id, role: "ORGANIZER" as const };
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Published book ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    const pendingKept = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: kept },
    });
    const keptId = pendingKept.contributions.find((item) => JSON.stringify(item.payload).includes(kept))?.id;
    assert.ok(keptId);
    const pendingRejected = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: rejected },
    });
    const rejectedId = pendingRejected.contributions.find((item) => JSON.stringify(item.payload).includes(rejected))?.id;
    assert.ok(rejectedId);
    await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "reviewContribution",
      contributionId: keptId,
      status: "APPROVED",
    });
    await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "reviewContribution",
      contributionId: rejectedId,
      status: "REJECTED",
    });
    await memoryBookService.publish(created.publicId, viewer);

    const draft = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: draftTitle,
      accessPolicy: { mode: "PUBLIC" },
    });
    assert.equal(draft.status, "DRAFT");
    assert.equal(draft.view, "draft");

    const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    const publicJson = JSON.stringify(toPublicReaderBook(view));
    assert.equal(publicJson.includes(kept), true);
    assert.equal(publicJson.includes(rejected), false);
    assert.equal(publicJson.includes(draftTitle), false);
    assert.equal(publicJson.includes(email), false);

    const revision = await prisma.memoryBookRevision.findFirst({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "desc" },
    });
    assert.ok(revision);
    const { snapshotFromPublishedDocument } = await import("../../memorybook-export/published-document");
    const { renderMemoryBookPdf } = await import("../../memorybook-export/pdf");
    const snapshot = snapshotFromPublishedDocument(revision.snapshotJson, { revisionId: revision.id });
    const snapshotText = JSON.stringify(snapshot);
    assert.equal(snapshotText.includes(kept), true);
    assert.equal(snapshotText.includes(rejected), false);
    assert.equal(snapshotText.includes(draftTitle), false);
    assert.equal(snapshotText.includes(email), false);
    const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.ok(pdf.pageCount >= 1);
    const raw = Buffer.from(pdf.bytes).toString("latin1");
    assert.equal(raw.includes(rejected), false);
    assert.equal(raw.includes(draftTitle), false);
    assert.equal(raw.includes(email), false);

    let publicStatus = 200;
    let publicText = "";
    try {
      const hidden = await memoryBookService.getForViewer(draft.publicId, {}, { view: "published", purpose: "json" });
      publicText = JSON.stringify(toPublicReaderBook(hidden));
    } catch (error) {
      const response = memoryBookErrorResponse(error);
      publicStatus = response.status;
      publicText = await response.text();
    }
    assert.equal(publicStatus, 403);
    assert.match(publicText, /NOT_PUBLISHED/);
    assert.equal(publicText.includes(draftTitle), false);
    assert.equal(publicText.includes(rejected), false);
    assert.equal(publicText.includes(email), false);

    const stillDraft = await prisma.memoryBook.findUniqueOrThrow({ where: { id: draft.id } });
    assert.equal(stillDraft.status, "DRAFT");
    assert.equal(stillDraft.publishedRevisionId, null);
    assert.equal(stillDraft.title, draftTitle);
  });
});
