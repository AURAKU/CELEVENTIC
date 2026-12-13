import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { memoryBookPublicPath, memoryBookQrPayload } from "@/lib/memorybook-qr";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-page-order.db, cloned from the rejected-tribute
 * disposable database. Never use prisma/dev.db, prisma/integration-test.db,
 * or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-page-order.db";
const RUN = randomUUID().slice(0, 8);
const QR_ORIGIN = "https://www.celeventic.com";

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
    assert.ok(file.includes("memorybook-page-order.db"));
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
      slug: `memorybook-order-${randomUUID().slice(0, 8)}`,
      title: "Memory order",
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
    if (contents instanceof PDFArray) {
      const parts: string[] = [];
      for (let index = 0; index < contents.size(); index += 1) {
        const item = contents.lookup(index);
        if (item instanceof PDFRawStream) parts.push(streamText(item));
      }
      return parts.join("\n");
    }
    return contents instanceof PDFRawStream ? streamText(contents) : "";
  });
}

describe("published page order", () => {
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

  it("keeps a published book's pages in stored order in the public reader and the PDF, and points the QR at that publicId", async () => {
    const organizer = await makeUser("Order Host");
    const event = await makeEvent(organizer.id);
    const viewer = { userId: organizer.id, role: "ORGANIZER" as const };
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Published order ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
      entitlements: { pageAllowance: 3 },
    });
    const createdIds = created.document.pages.map((page) => page.id);
    assert.equal(createdIds.length, 3);
    const markerById = new Map(createdIds.map((id, index) => [id, `MBP${index + 1}${RUN}`]));
    const marked = {
      ...created.document,
      pages: created.document.pages.map((page) => {
        const text = markerById.get(page.id) ?? "";
        return {
          ...page,
          blocksJson: [{ id: `mark-${indexOf(createdIds, page.id)}`, kind: "text", type: "text", text, content: text }],
        };
      }),
    };
    await memoryBookService.saveDocument(created.publicId, viewer, { type: "autosave", document: marked });
    const storedOrder = [createdIds[2]!, createdIds[0]!, createdIds[1]!];
    await memoryBookService.saveDocument(created.publicId, viewer, { type: "reorder", pageIds: storedOrder });

    const stored = await prisma.memoryBookPage.findMany({
      where: { bookId: created.id },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, sortOrder: true },
    });
    const storedIds = stored.map((page) => page.id);
    assert.deepEqual(storedIds, storedOrder);
    assert.deepEqual(stored.map((page) => page.sortOrder), [0, 1, 2]);
    assert.notDeepEqual(storedIds, createdIds);

    await memoryBookService.publish(created.publicId, viewer);
    const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    const book = toPublicReaderBook(view);
    assert.equal(book.publicId, created.publicId);
    assert.deepEqual(book.pages.map((page) => page.id), storedIds);
    assert.deepEqual(book.pages.map((page) => page.sortOrder), [0, 1, 2]);
    assert.deepEqual(
      book.pages.map((page) => page.blocksJson.map((block) => block.content).join("")),
      storedIds.map((id) => markerById.get(id))
    );

    const revision = await prisma.memoryBookRevision.findFirst({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "desc" },
    });
    assert.ok(revision);
    const { snapshotFromPublishedDocument } = await import("../../memorybook-export/published-document");
    const { renderMemoryBookPdf } = await import("../../memorybook-export/pdf");
    const snapshot = snapshotFromPublishedDocument(revision.snapshotJson, { revisionId: revision.id });
    assert.deepEqual(snapshot.pages.map((page) => page.id), storedIds);
    const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.equal(pdf.pageCount, storedIds.length);
    const pageText = await pdfPageText(pdf.bytes);
    assert.equal(pageText.length, storedIds.length);
    storedIds.forEach((id, index) => {
      const marker = markerById.get(id) ?? "";
      assert.equal(pageText[index]?.includes(marker), true);
      storedIds.forEach((otherId, otherIndex) => {
        if (otherIndex === index) return;
        assert.equal(pageText[otherIndex]?.includes(marker), false);
        assert.equal(pageText[index]?.includes(markerById.get(otherId) ?? "\0"), false);
      });
    });

    const destination = memoryBookPublicPath(book.publicId);
    assert.equal(destination, `/memorybook/${book.publicId}`);
    const payload = memoryBookQrPayload(QR_ORIGIN, book.publicId);
    const qr = new URL(payload);
    assert.equal(qr.origin, QR_ORIGIN);
    assert.equal(qr.pathname, destination);
    assert.equal(qr.search, "");
    assert.equal(qr.hash, "");
    for (const marker of markerById.values()) {
      assert.equal(destination.includes(marker), false);
      assert.equal(payload.includes(marker), false);
    }
  });
});

function indexOf(ids: string[], id: string): number {
  const index = ids.indexOf(id);
  assert.ok(index >= 0);
  return index + 1;
}
