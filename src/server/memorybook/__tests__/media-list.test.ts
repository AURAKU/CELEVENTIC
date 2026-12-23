import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MEMORY_BOOK_MEDIA_LIMIT } from "@/lib/pagination";
import { MEMORYBOOK_MESSAGES } from "@/lib/i18n/memorybook-messages";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-media-list.db. Never use prisma/dev.db,
 * prisma/integration-test.db, or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-media-list.db";
const RUN = randomUUID().slice(0, 8);
const root = path.resolve(".");

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];
type MediaList = (typeof import("../../../app/api/funeral-memorybook/media/media-list"))["memoryBookMediaList"];
type ErrorResponse = (typeof import("../../../app/api/funeral-memorybook/respond"))["memoryBookErrorResponse"];
type PublicBook = (typeof import("../public-reader"))["toPublicReaderBook"];

let prisma: Prisma;
let memoryBookService: Service;
let memoryBookMediaList: MediaList;
let memoryBookErrorResponse: ErrorResponse;
let toPublicReaderBook: PublicBook;
const userIds: string[] = [];

function readProject(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

async function load() {
  assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
  assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("prisma/dev.db"), false);
  if (!prisma) {
    ({ memoryBookMediaList } = await import("../../../app/api/funeral-memorybook/media/media-list"));
    ({ memoryBookErrorResponse } = await import("../../../app/api/funeral-memorybook/respond"));
    ({ memoryBookService, toPublicReaderBook } = await import("../index"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-media-list.db"));
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("dev.db"), false);
  }
}

async function makeUser(name: string, role: "ORGANIZER" | "ADMIN" = "ORGANIZER") {
  const user = await prisma.user.create({
    data: {
      name,
      role,
      email: `${name.replace(/\s+/g, "-").toLowerCase()}-${RUN}-${randomUUID().slice(0, 6)}@example.com`,
    },
  });
  userIds.push(user.id);
  return user;
}

async function makeEvent(organizerId: string) {
  return prisma.event.create({
    data: {
      slug: `memorybook-media-${randomUUID().slice(0, 8)}`,
      title: "Memory media",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

function mediaRequest(publicId: string, query = "") {
  const id = publicId ? `publicId=${encodeURIComponent(publicId)}` : "";
  const extra = query ? `${id ? "&" : ""}${query}` : "";
  const qs = [id, extra].filter(Boolean).join("&");
  return new Request(`http://studio.test/api/funeral-memorybook/media${qs ? `?${qs}` : ""}`);
}

async function addImage(publicId: string, userId: string, caption: string, index: number) {
  await memoryBookService.saveDocument(publicId, { userId, role: "ORGANIZER" }, {
    type: "registerMedia",
    kind: "IMAGE",
    storageKey: `uploads/memorybook/photo-${index}-${RUN}.jpg`,
    caption,
    attribution: "Family",
    byteSize: 32,
  });
}

describe("memory book media route", () => {
  it("pages the editor library and leaves the public reader published-only", () => {
    assert.equal(MEMORY_BOOK_MEDIA_LIMIT, 8);
    // Route stays thin for Next route types; auth order is route session → handler access → list.
    const route = readProject("src/app/api/funeral-memorybook/media/route.ts");
    const handler = readProject("src/app/api/funeral-memorybook/media/media-list.ts");
    const list = route.slice(route.indexOf("export async function GET"));
    assert.match(list, /getSession/);
    assert.match(list, /memoryBookMediaList/);
    assert.ok(list.indexOf("getSession") < list.indexOf("memoryBookMediaList"));
    assert.match(handler, /verifyEventAccess/);
    assert.match(handler, /listMedia/);
    assert.ok(handler.indexOf("UNAUTHORIZED") >= 0 || handler.indexOf("Unauthorized") >= 0);
    assert.ok(handler.indexOf("verifyEventAccess") < handler.indexOf("listMedia"));
    assert.match(handler, /parsePaginationFromUrl/);
    assert.match(handler, /MEMORY_BOOK_MEDIA_LIMIT/);
    assert.equal(route.includes("MemoryBookDashboardSection"), false);
    assert.equal(route.includes("published-signature"), false);

    const service = readProject("src/server/memorybook/service.ts");
    const method = service.slice(service.indexOf("async listMedia"), service.indexOf("async getForViewer"));
    const countAt = method.indexOf("memoryBookMedia.count");
    const windowAt = method.indexOf("listWindow");
    assert.ok(countAt >= 0 && windowAt > countAt);
    assert.match(method, /bookId: book\.id/);
    assert.match(method, /window\.skip/);
    assert.match(method, /take: window\.limit/);
    assert.equal(method.includes("accessPolicyJson"), false);
    assert.equal(method.includes("email"), false);

    const editor = readProject("src/components/memorybook-studio/use-editor.ts");
    const shell = readProject("src/components/memorybook-studio/studio-shell.tsx");
    assert.match(editor, /MEMORYBOOK_API\.library/);
    assert.match(editor, /MEMORY_BOOK_MEDIA_LIMIT/);
    assert.match(editor, /setMediaPage\(returnedPage\)/);
    assert.match(shell, /studio\.noMediaYet/);
    assert.match(shell, /studio\.emptyMediaPage/);
    assert.match(shell, /studio\.mediaListError/);
    assert.match(shell, /text-red-800/);
    assert.match(shell, /mediaPages > 1/);
    assert.match(shell, /studio\.previous/);
    assert.match(shell, /studio\.next/);
    assert.equal(shell.includes("MemoryBookDashboardSection"), false);
    assert.equal(shell.includes("published-signature"), false);
    assert.equal(editor.includes("MemoryBookDashboardSection"), false);
    assert.notEqual(MEMORYBOOK_MESSAGES.en["studio.noMediaYet"], MEMORYBOOK_MESSAGES.en["studio.emptyMediaPage"]);
    assert.equal(typeof MEMORYBOOK_MESSAGES.fr["studio.noMediaYet"], "string");
    assert.equal(typeof MEMORYBOOK_MESSAGES.zh["studio.emptyMediaPage"], "string");

    const publicRoute = readProject("src/app/api/funeral-memorybook/public/[publicId]/route.ts");
    assert.match(publicRoute, /view: "published"/);
    assert.match(publicRoute, /toPublicReaderBook/);
    assert.equal(publicRoute.includes("listMedia"), false);
    assert.equal(publicRoute.includes("memoryBookMediaList"), false);
    const gallery = readProject("src/components/memorybook-studio/template-gallery.tsx");
    assert.equal(gallery.includes("published-signature"), false);
  });
});

describe("memory book media list", () => {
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

  it("returns only that book's media to the organizer or an administrator", async () => {
    const organizer = await makeUser("Media Host");
    const stranger = await makeUser("Media Stranger");
    const admin = await makeUser("Media Admin", "ADMIN");
    const event = await makeEvent(organizer.id);
    const otherEvent = await makeEvent(stranger.id);
    const kept = `kept-${randomUUID()}`;
    const email = `tribute-keeper-${RUN}@example.com`;
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Media draft ${RUN}`,
      accessPolicy: { mode: "PASSWORD", password: "quiet-room" },
    });
    await prisma.memoryBook.update({
      where: { publicId: created.publicId },
      data: { accessPolicyJson: { mode: "PASSWORD", note: kept, password: "quiet-room" } },
    });
    const captions = [`Portrait 0 ${RUN}`, `Portrait 1 ${RUN}`, `Portrait 2 ${RUN}`];
    for (let index = 0; index < captions.length; index += 1) {
      await addImage(created.publicId, organizer.id, captions[index]!, index);
    }
    await memoryBookService.saveDocument(created.publicId, { userId: organizer.id, role: "ORGANIZER" }, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: `Private draft tribute ${RUN}` },
    });

    const sibling = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Sibling book ${RUN}`,
    });
    const siblingCaption = `Sibling portrait ${RUN}`;
    await addImage(sibling.publicId, organizer.id, siblingCaption, 20);

    const other = await memoryBookService.create({
      eventId: otherEvent.id,
      actorId: stranger.id,
      actorRole: "ORGANIZER",
      title: `Other event book ${RUN}`,
    });
    const otherCaption = `Other event portrait ${RUN}`;
    await addImage(other.publicId, stranger.id, otherCaption, 30);

    const session = { user: { id: organizer.id, role: "ORGANIZER" as const } };
    const listed = await memoryBookMediaList(mediaRequest(created.publicId), session);
    assert.equal(listed.status, 200);
    const body = await listed.json();
    const encoded = JSON.stringify(body);
    assert.equal(encoded.includes(kept), false);
    assert.equal(encoded.includes("quiet-room"), false);
    assert.equal(encoded.includes("passwordHash"), false);
    assert.equal(encoded.includes("retrievalKey"), false);
    assert.equal(encoded.includes("downloadToken"), false);
    assert.equal(encoded.includes("accessPolicyJson"), false);
    assert.equal(encoded.includes(email), false);
    assert.equal(encoded.includes("@"), false);
    assert.equal(encoded.includes(siblingCaption), false);
    assert.equal(encoded.includes(otherCaption), false);
    assert.equal(encoded.includes(sibling.publicId), false);
    assert.equal(encoded.includes(other.publicId), false);
    assert.equal(encoded.includes(`Private draft tribute ${RUN}`), false);
    assert.equal(body.data.page, 1);
    assert.equal(body.data.pages, 1);
    assert.equal(body.data.total, 3);
    assert.equal(body.data.limit, 8);
    assert.equal(body.data.items.length, 3);
    const keys = Object.keys(body.data.items[0]).sort();
    assert.deepEqual(keys, ["attribution", "caption", "id", "kind", "posterKey", "storageKey", "transcript"]);
    for (const caption of captions) {
      assert.equal(body.data.items.some((item: { caption: string }) => item.caption === caption), true);
    }

    const asAdmin = await memoryBookMediaList(mediaRequest(created.publicId), {
      user: { id: admin.id, role: "ADMIN" },
    });
    assert.equal(asAdmin.status, 200);
    const adminBody = await asAdmin.json();
    assert.equal(adminBody.data.total, 3);
    assert.equal(JSON.stringify(adminBody).includes(otherCaption), false);

    const asStranger = await memoryBookMediaList(mediaRequest(created.publicId), {
      user: { id: stranger.id, role: "ORGANIZER" },
    });
    assert.equal(asStranger.status, 403);
    const strangerText = await asStranger.text();
    assert.equal(strangerText.includes(captions[0]!), false);
    assert.equal(strangerText.includes(kept), false);
    assert.equal(strangerText.includes(email), false);
    assert.equal(JSON.parse(strangerText).code, "FORBIDDEN");

    const loggedOut = await memoryBookMediaList(mediaRequest(created.publicId), null);
    assert.equal(loggedOut.status, 401);
    const loggedOutText = await loggedOut.text();
    assert.equal(loggedOutText.includes(captions[0]!), false);
    assert.equal(loggedOutText.includes(kept), false);
    assert.equal(JSON.parse(loggedOutText).code, "UNAUTHORIZED");

    const missing = await memoryBookMediaList(mediaRequest(""), session);
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).code, "INVALID");

    const first = await memoryBookMediaList(mediaRequest(created.publicId, "page=1&limit=1"), session);
    const second = await memoryBookMediaList(mediaRequest(created.publicId, "page=2&limit=1"), session);
    const firstBody = await first.json();
    const secondBody = await second.json();
    assert.equal(firstBody.data.items.length, 1);
    assert.equal(secondBody.data.items.length, 1);
    assert.notEqual(firstBody.data.items[0].id, secondBody.data.items[0].id);

    const clamped = await memoryBookMediaList(mediaRequest(created.publicId, "page=40&limit=1"), session);
    assert.equal(clamped.status, 200);
    const clampedBody = await clamped.json();
    assert.equal(clampedBody.data.total, 3);
    assert.equal(clampedBody.data.pages, 3);
    assert.equal(clampedBody.data.page, 3);
    assert.equal(clampedBody.data.limit, 1);
    assert.equal(clampedBody.data.items.length, 1);
    assert.equal(captions.includes(clampedBody.data.items[0].caption), true);

    const capped = await memoryBookMediaList(mediaRequest(created.publicId, "limit=500"), session);
    const cappedBody = await capped.json();
    assert.equal(cappedBody.data.limit, 100);
    assert.equal(cappedBody.data.items.length, 3);

    const emptyBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Empty media ${RUN}`,
    });
    const none = await memoryBookMediaList(mediaRequest(emptyBook.publicId, "page=6"), session);
    assert.equal(none.status, 200);
    const noneBody = await none.json();
    assert.equal(noneBody.data.total, 0);
    assert.equal(noneBody.data.page, 1);
    assert.equal(noneBody.data.pages, 1);
    assert.equal(noneBody.data.limit, 8);
    assert.deepEqual(noneBody.data.items, []);

    const publicRoute = readProject("src/app/api/funeral-memorybook/public/[publicId]/route.ts");
    assert.match(publicRoute, /view: "published"/);
    assert.equal(publicRoute.includes("listMedia"), false);
    let publicStatus = 200;
    let publicText = "";
    try {
      const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
      publicText = JSON.stringify(toPublicReaderBook(view));
    } catch (error) {
      const response = memoryBookErrorResponse(error);
      publicStatus = response.status;
      publicText = await response.text();
    }
    assert.equal(publicStatus, 403);
    assert.match(publicText, /NOT_PUBLISHED/);
    assert.equal(publicText.includes(captions[0]!), false);
    assert.equal(publicText.includes(kept), false);
    assert.equal(publicText.includes("quiet-room"), false);
  });

  it("keeps a rejected tribute out of the public reader and the PDF", async () => {
    const organizer = await makeUser("Tribute Host");
    const event = await makeEvent(organizer.id);
    const email = `public-tribute-${RUN}@example.com`;
    const kept = `Kept remembrance line ${RUN}`;
    const rejected = `Rejected secret line ${RUN}`;
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Published book ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    const viewer = { userId: organizer.id, role: "ORGANIZER" };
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

    const view = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    const publicJson = JSON.stringify(toPublicReaderBook(view));
    assert.equal(publicJson.includes(kept), true);
    assert.equal(publicJson.includes(rejected), false);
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
    assert.equal(snapshotText.includes(email), false);
    const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.ok(pdf.pageCount >= 1);
    const raw = Buffer.from(pdf.bytes).toString("latin1");
    assert.equal(raw.includes(rejected), false);
    assert.equal(raw.includes(email), false);

    const listed = await memoryBookMediaList(mediaRequest(created.publicId), {
      user: { id: organizer.id, role: "ORGANIZER" },
    });
    assert.equal(listed.status, 200);
    const listedText = JSON.stringify(await listed.json());
    assert.equal(listedText.includes(rejected), false);
    assert.equal(listedText.includes(email), false);
    assert.equal(listedText.includes("@"), false);
  });
});
