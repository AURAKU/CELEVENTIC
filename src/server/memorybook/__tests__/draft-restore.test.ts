import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import type { MemoryBookDocument } from "../contract";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-draft-restore.db, cloned from the tribute-moderation
 * disposable database. Never use prisma/dev.db, prisma/integration-test.db,
 * or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-draft-restore.db";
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
    assert.ok(file.includes("memorybook-draft-restore.db"));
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
      slug: `memorybook-restore-${randomUUID().slice(0, 8)}`,
      title: "Memory restore",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

function withMarker(document: MemoryBookDocument, marker: string): MemoryBookDocument {
  return {
    ...document,
    pages: document.pages.map((page, index) => ({
      ...page,
      blocksJson: [{ id: `mark-${index + 1}`, kind: "text", type: "text", text: marker, content: marker }],
    })),
  };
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

describe("draft restore public read", () => {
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

  it("keeps a restored revision in the working draft off the public reader and the PDF until a new publish", async () => {
    const organizer = await makeUser("Restore Host");
    const event = await makeEvent(organizer.id);
    const older = `MBO${RUN}`;
    const published = `MBP${RUN}`;
    const working = `MBW${RUN}`;
    const viewer = { userId: organizer.id, role: "ORGANIZER" as const };
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Published restore ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
      entitlements: { pageAllowance: 3 },
    });
    assert.equal(created.document.pages.length, 3);

    let document = created.document;
    async function saveMarker(marker: string) {
      const saved = await memoryBookService.saveDocument(created.publicId, viewer, {
        type: "autosave",
        document: withMarker(document, marker),
      });
      document = saved.document;
      return saved;
    }

    await saveMarker(older);
    const firstPublished = await memoryBookService.publish(created.publicId, viewer);
    const olderRevisionId = firstPublished.publishedRevisionId;
    assert.ok(olderRevisionId);
    assert.equal(firstPublished.view, "published");
    assert.equal(JSON.stringify(firstPublished.document).includes(older), true);

    await saveMarker(published);
    const secondPublished = await memoryBookService.publish(created.publicId, viewer);
    const publishedId = secondPublished.publishedRevisionId;
    assert.ok(publishedId);
    assert.notEqual(publishedId, olderRevisionId);
    assert.equal(secondPublished.status, "PUBLISHED");
    assert.equal(JSON.stringify(secondPublished.document).includes(published), true);
    assert.equal(JSON.stringify(secondPublished.document).includes(older), false);

    const frozenBefore = await prisma.memoryBookRevision.findMany({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "asc" },
      select: { id: true, snapshotJson: true },
    });
    assert.deepEqual(
      frozenBefore.map((row) => row.id),
      [olderRevisionId, publishedId]
    );
    const frozen = frozenBefore.map((row) => JSON.stringify(row.snapshotJson));

    const drafted = await saveMarker(working);
    assert.equal(drafted.view, "draft");
    assert.equal(drafted.status, "PUBLISHED");
    assert.equal(drafted.publishedRevisionId, publishedId);
    const draftedJson = JSON.stringify(drafted.document);
    assert.equal(draftedJson.includes(working), true);
    assert.equal(draftedJson.includes(published), false);
    assert.equal(draftedJson.includes(older), false);

    const { snapshotFromPublishedDocument } = await import("../../memorybook-export/published-document");
    const { renderMemoryBookPdf } = await import("../../memorybook-export/pdf");

    async function assertPublishedSurface() {
      const row = await prisma.memoryBook.findUniqueOrThrow({
        where: { id: created.id },
        select: { status: true, publishedRevisionId: true },
      });
      assert.equal(row.status, "PUBLISHED");
      assert.equal(row.publishedRevisionId, publishedId);
      assert.equal(await prisma.memoryBookRevision.count({ where: { bookId: created.id, immutable: true } }), 2);

      const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
      const publicJson = JSON.stringify(toPublicReaderBook(view));
      assert.equal(view.view, "published");
      assert.equal(view.status, "PUBLISHED");
      assert.equal(view.publishedRevisionId, publishedId);
      assert.equal(publicJson.includes(published), true);
      assert.equal(publicJson.includes(older), false);
      assert.equal(publicJson.includes(working), false);

      if (!publishedId) throw new Error("published revision missing");
      const revision = await prisma.memoryBookRevision.findFirstOrThrow({
        where: { id: publishedId, bookId: created.id, immutable: true },
      });
      const snapshotText = JSON.stringify(revision.snapshotJson);
      assert.equal(snapshotText.includes(published), true);
      assert.equal(snapshotText.includes(older), false);
      assert.equal(snapshotText.includes(working), false);
      const snapshot = snapshotFromPublishedDocument(revision.snapshotJson, { revisionId: revision.id });
      const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
      assert.equal(pdf.pageCount, 3);
      const visible = (await pdfPageText(pdf.bytes)).join("\n");
      assert.equal(visible.includes(published), true);
      assert.equal(visible.includes(older), false);
      assert.equal(visible.includes(working), false);
    }

    await assertPublishedSurface();

    const restored = await memoryBookService.restoreRevision(created.publicId, olderRevisionId, viewer);
    assert.equal(restored.view, "draft");
    assert.equal(restored.status, "PUBLISHED");
    assert.equal(restored.publishedRevisionId, publishedId);
    const restoredJson = JSON.stringify(restored.document);
    assert.equal(restoredJson.includes(older), true);
    assert.equal(restoredJson.includes(published), false);
    assert.equal(restoredJson.includes(working), false);

    const draftRow = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: created.id, immutable: false },
    });
    assert.equal(draftRow.publishedAt, null);
    assert.equal(draftRow.immutable, false);

    await assertPublishedSurface();

    const frozenAfter = await prisma.memoryBookRevision.findMany({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "asc" },
      select: { snapshotJson: true },
    });
    assert.deepEqual(
      frozenAfter.map((row) => JSON.stringify(row.snapshotJson)),
      frozen
    );
  });
});
