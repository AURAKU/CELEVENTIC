import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MEMORYBOOK_MESSAGES } from "@/lib/i18n/memorybook-messages";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-studio-list.db. Never use prisma/dev.db,
 * prisma/integration-test.db, or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-studio-list.db";
const RUN = randomUUID().slice(0, 8);
const root = path.resolve(".");

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];
type ListHandler = (typeof import("../../../app/api/funeral-memorybook/event-list"))["eventMemoryBookList"];
type ErrorResponse = (typeof import("../../../app/api/funeral-memorybook/respond"))["memoryBookErrorResponse"];
type PublicBook = (typeof import("../public-reader"))["toPublicReaderBook"];

let prisma: Prisma;
let memoryBookService: Service;
let eventMemoryBookList: ListHandler;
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
    ({ eventMemoryBookList } = await import("../../../app/api/funeral-memorybook/event-list"));
    ({ memoryBookErrorResponse } = await import("../../../app/api/funeral-memorybook/respond"));
    ({ memoryBookService, toPublicReaderBook } = await import("../index"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-studio-list.db"));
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
      slug: `memorybook-list-${randomUUID().slice(0, 8)}`,
      title: "Memory list",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

function listRequest(eventId: string, query = "") {
  const extra = query ? `&${query}` : "";
  return new Request(`http://studio.test/api/funeral-memorybook?eventId=${encodeURIComponent(eventId)}${extra}`);
}

describe("memory book studio catalogue", () => {
  it("keeps catalogue review status and shows a denial instead of an empty shelf", () => {
    const gallery = readProject("src/components/memorybook-studio/template-gallery.tsx");
    const service = readProject("src/server/memorybook/service.ts");
    const list = service.slice(service.indexOf("async listForEvent"), service.indexOf("async checkAccess"));
    const countAt = list.indexOf("memoryBook.count");
    const windowAt = list.indexOf("listWindow");
    assert.ok(countAt >= 0 && windowAt > countAt);
    assert.match(list, /window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /publicId: true, title: true, status: true, updatedAt: true/);
    assert.equal(list.includes("accessPolicyJson"), false);
    assert.equal(list.includes("email"), false);

    assert.match(gallery, /MEMORYBOOK_CATALOGUE_STATUS/);
    assert.equal(gallery.includes("published-signature"), false);
    assert.equal(gallery.includes("MemoryBookDashboardSection"), false);
    assert.match(gallery, /studio\.noBooksYet/);
    assert.match(gallery, /studio\.emptyPage/);
    assert.match(gallery, /studio\.listError/);
    assert.match(gallery, /text-red-800/);
    assert.match(gallery, /pages > 1/);
    assert.match(gallery, /studio\.previous/);
    assert.match(gallery, /studio\.next/);
    assert.match(gallery, /returnedPage/);
    assert.match(gallery, /setPage\(returnedPage\)/);
    assert.match(gallery, /\/studio\/memorybook\/\$\{encodeURIComponent\(book\.publicId\)\}/);
    assert.equal(gallery.includes("if (!response.ok) return []"), false);
    assert.equal(gallery.includes("book.publicId || book.id"), false);
    assert.equal(typeof MEMORYBOOK_MESSAGES.fr["studio.noBooksYet"], "string");
    assert.equal(typeof MEMORYBOOK_MESSAGES.zh["studio.emptyPage"], "string");
    assert.notEqual(MEMORYBOOK_MESSAGES.en["studio.noBooksYet"], MEMORYBOOK_MESSAGES.en["studio.emptyPage"]);
  });
});

describe("memory book studio list", () => {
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

  it("lets the organizer and an administrator list a draft, and hides that draft from everyone else", async () => {
    const organizer = await makeUser("List Host");
    const stranger = await makeUser("List Stranger");
    const admin = await makeUser("List Admin", "ADMIN");
    const event = await makeEvent(organizer.id);
    const other = await makeEvent(stranger.id);
    const draftTitle = `Remembrance draft ${RUN}`;
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: draftTitle,
    });
    assert.equal(created.status, "DRAFT");
    const kept = `kept-${randomUUID()}`;
    await prisma.memoryBook.update({
      where: { publicId: created.publicId },
      data: { accessPolicyJson: { mode: "PASSWORD", note: kept } },
    });
    const otherBook = await memoryBookService.create({
      eventId: other.id,
      actorId: stranger.id,
      actorRole: "ORGANIZER",
      title: `Other event ${RUN}`,
    });

    const listed = await eventMemoryBookList(listRequest(event.id), {
      user: { id: organizer.id, role: "ORGANIZER" },
    });
    assert.equal(listed.status, 200);
    const body = await listed.json();
    const encoded = JSON.stringify(body);
    assert.equal(encoded.includes(kept), false);
    assert.equal(encoded.includes("passwordHash"), false);
    assert.equal(encoded.includes("retrievalKey"), false);
    assert.equal(encoded.includes("downloadToken"), false);
    assert.equal(encoded.includes("accessPolicyJson"), false);
    assert.equal(encoded.includes("@"), false);
    const match = body.data.items.find((item: { publicId: string }) => item.publicId === created.publicId);
    assert.ok(match);
    assert.equal(match.title, draftTitle);
    assert.equal(match.status, "DRAFT");
    assert.equal(typeof match.updatedAt, "string");
    assert.deepEqual(Object.keys(match).sort(), ["publicId", "status", "title", "updatedAt"]);
    assert.equal(
      body.data.items.some((item: { publicId: string }) => item.publicId === otherBook.publicId),
      false
    );
    assert.equal(body.data.limit, 20);
    assert.equal(body.data.page, 1);

    const asAdmin = await eventMemoryBookList(listRequest(event.id), {
      user: { id: admin.id, role: "ADMIN" },
    });
    assert.equal(asAdmin.status, 200);
    const adminBody = await asAdmin.json();
    assert.equal(
      adminBody.data.items.some((item: { publicId: string; status: string }) => item.publicId === created.publicId && item.status === "DRAFT"),
      true
    );

    const asStranger = await eventMemoryBookList(listRequest(event.id), {
      user: { id: stranger.id, role: "ORGANIZER" },
    });
    assert.equal(asStranger.status, 403);
    const strangerText = await asStranger.text();
    assert.equal(strangerText.includes(draftTitle), false);
    assert.equal(strangerText.includes(kept), false);
    assert.equal(JSON.parse(strangerText).code, "FORBIDDEN");

    const loggedOut = await eventMemoryBookList(listRequest(event.id), null);
    assert.equal(loggedOut.status, 401);
    const loggedOutText = await loggedOut.text();
    assert.equal(loggedOutText.includes(draftTitle), false);
    assert.equal(loggedOutText.includes(kept), false);
    assert.equal(JSON.parse(loggedOutText).code, "UNAUTHORIZED");

    const publicRoute = readProject("src/app/api/funeral-memorybook/public/[publicId]/route.ts");
    assert.match(publicRoute, /view: "published"/);
    assert.match(publicRoute, /toPublicReaderBook/);
    assert.equal(publicRoute.includes("listForEvent"), false);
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
    assert.equal(publicText.includes(draftTitle), false);
    assert.equal(publicText.includes(kept), false);
  });

  it("clamps a page past the end and keeps an empty event on page 1", async () => {
    const organizer = await makeUser("Page Host");
    const event = await makeEvent(organizer.id);
    const empty = await makeEvent(organizer.id);
    const ids: string[] = [];
    for (let index = 0; index < 3; index += 1) {
      const book = await memoryBookService.create({
        eventId: event.id,
        actorId: organizer.id,
        actorRole: "ORGANIZER",
        title: `Page ${index} ${RUN}`,
      });
      ids.push(book.publicId);
    }
    const session = { user: { id: organizer.id, role: "ORGANIZER" as const } };
    const clamped = await eventMemoryBookList(listRequest(event.id, "page=40&limit=1"), session);
    assert.equal(clamped.status, 200);
    const clampedBody = await clamped.json();
    assert.equal(clampedBody.data.total, 3);
    assert.equal(clampedBody.data.pages, 3);
    assert.equal(clampedBody.data.page, 3);
    assert.equal(clampedBody.data.limit, 1);
    assert.equal(clampedBody.data.items.length, 1);
    assert.equal(ids.includes(clampedBody.data.items[0].publicId), true);

    const capped = await eventMemoryBookList(listRequest(event.id, "limit=500"), session);
    const cappedBody = await capped.json();
    assert.equal(cappedBody.data.limit, 100);
    assert.equal(cappedBody.data.items.length, 3);

    const none = await eventMemoryBookList(listRequest(empty.id, "page=6"), session);
    assert.equal(none.status, 200);
    const noneBody = await none.json();
    assert.equal(noneBody.data.total, 0);
    assert.equal(noneBody.data.page, 1);
    assert.equal(noneBody.data.pages, 1);
    assert.deepEqual(noneBody.data.items, []);
  });
});
