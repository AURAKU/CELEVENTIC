import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { tributeText } from "../tribute-text";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-tribute-moderation.db, cloned from the page-order
 * disposable database. Never use prisma/dev.db, prisma/integration-test.db,
 * or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-tribute-moderation.db";
const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];
type PublicBook = (typeof import("../public-reader"))["toPublicReaderBook"];

let prisma: Prisma;
let memoryBookService: Service;
let toPublicReaderBook: PublicBook;
const userIds: string[] = [];

async function load() {
  assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
  assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("prisma/dev.db"), false);
  if (!prisma) {
    ({ memoryBookService, toPublicReaderBook } = await import("../index"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-tribute-moderation.db"));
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
      slug: `memorybook-moderation-${randomUUID().slice(0, 8)}`,
      title: "Memory moderation",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

function streamText(stream: PDFRawStream): string {
  return visiblePdfText(Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1"));
}

/** pdf-lib writes WinAnsi text as hex or literal strings. Keep those bytes, in draw order. */
function visiblePdfText(content: string): string {
  const parts: string[] = [];
  for (const match of content.matchAll(/<([0-9A-Fa-f\s]+)>/g)) {
    const digits = match[1].replace(/\s+/g, "");
    if (digits.length < 2 || digits.length % 2 !== 0) continue;
    let text = "";
    for (let index = 0; index < digits.length; index += 2) {
      text += String.fromCharCode(Number.parseInt(digits.slice(index, index + 2), 16));
    }
    parts.push(text);
  }
  for (const match of content.matchAll(/\(((?:\\.|[^)\\])*)\)/g)) {
    parts.push(match[1].replace(/\\([()\\])/g, "$1"));
  }
  return parts.join("\n");
}

async function pdfPageText(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const contents = page.node.Contents();
    if (!contents) return "";
    const parts: string[] = [];
    if (contents instanceof PDFArray) {
      for (let index = 0; index < contents.size(); index += 1) {
        const item = contents.lookup(index);
        if (item instanceof PDFRawStream) parts.push(streamText(item));
      }
      return parts.join("\n");
    }
    return contents instanceof PDFRawStream ? streamText(contents) : "";
  });
}

function idForMarker(contributions: Array<{ id: string; payload: unknown }>, marker: string): string {
  const match = contributions.find((item) => tributeText(item.payload) === marker);
  assert.ok(match);
  return match.id;
}

describe("tribute moderation public read", () => {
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

  it("keeps a tribute awaiting review out of the public reader and the PDF, and keeps an approved tribute in both", async () => {
    const organizer = await makeUser("Moderation Host");
    const event = await makeEvent(organizer.id);
    const email = `moderation-${RUN}@example.com`;
    const approved = `MBA${RUN}`;
    const waiting = `MBW${RUN}`;
    const viewer = { userId: organizer.id, role: "ORGANIZER" as const };
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Published moderation ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    const submittedApproved = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: approved },
    });
    const approvedId = idForMarker(submittedApproved.contributions, approved);
    const submittedWaiting = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: waiting },
    });
    const waitingId = idForMarker(submittedWaiting.contributions, waiting);
    assert.equal(submittedWaiting.contributions.find((item) => item.id === approvedId)?.status, "PENDING");
    assert.equal(submittedWaiting.contributions.find((item) => item.id === waitingId)?.status, "PENDING");
    await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "reviewContribution",
      contributionId: approvedId,
      status: "APPROVED",
    });

    const stored = await prisma.memoryBookContribution.findMany({
      where: { bookId: created.id },
      select: { id: true, status: true },
    });
    const statusById = new Map(stored.map((row) => [row.id, row.status]));
    assert.equal(stored.length, 2);
    assert.equal(statusById.get(approvedId), "APPROVED");
    assert.equal(statusById.get(waitingId), "PENDING");

    await memoryBookService.publish(created.publicId, viewer);
    const afterPublish = await prisma.memoryBookContribution.findMany({
      where: { bookId: created.id },
      select: { id: true, status: true },
    });
    const publishedStatus = new Map(afterPublish.map((row) => [row.id, row.status]));
    assert.equal(publishedStatus.get(approvedId), "APPROVED");
    assert.equal(publishedStatus.get(waitingId), "PENDING");

    const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    const publicJson = JSON.stringify(toPublicReaderBook(view));
    assert.equal(publicJson.includes(approved), true);
    assert.equal(publicJson.includes(waiting), false);
    assert.equal(publicJson.includes(email), false);

    const revision = await prisma.memoryBookRevision.findFirst({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "desc" },
    });
    assert.ok(revision);
    const { snapshotFromPublishedDocument } = await import("../../memorybook-export/published-document");
    const { renderMemoryBookPdf } = await import("../../memorybook-export/pdf");
    const snapshot = snapshotFromPublishedDocument(revision.snapshotJson, { revisionId: revision.id });
    const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.ok(pdf.pageCount >= 1);
    const visible = (await pdfPageText(pdf.bytes)).join("\n");
    assert.equal(visible.includes(approved), true);
    assert.equal(visible.includes(waiting), false);
    assert.equal(visible.includes(email), false);
  });
});
