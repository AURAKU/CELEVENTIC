import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import sharp from "sharp";
import jsQR from "jsqr";
import { prisma } from "@/lib/prisma";
import { TICKET_QR_PREVIEW_SENTINEL } from "@/lib/ticketing-publishing";
import { createTicketSnapshot, TICKET_DESIGN_KIND } from "@/lib/ticketing-studio/model";
import { createTicketDraft, getTicketDraft, listTicketDrafts, updateTicketDraft } from "@/services/ticketing-studio/draft.service";
import {
  PublishingAccessError,
  assignRevision,
  getIssued,
  getRevision,
  issueHolderTicket,
  publishRevision,
  renderIssuedTicketPng,
} from "../publishing.service";

const stamp = Date.now().toString(36);
const emails = [`phase3-pub-a-${stamp}@example.test`, `phase3-pub-b-${stamp}@example.test`];
const userIds: string[] = [];
const eventIds: string[] = [];

async function user(email: string) {
  const row = await prisma.user.create({
    data: { name: "Phase 3 Synthetic", email, status: "ACTIVE", isVerified: true, role: "ORGANIZER" },
    select: { id: true },
  });
  userIds.push(row.id);
  return row;
}

async function eventFor(organizerId: string, title: string, slug: string) {
  const row = await prisma.event.create({
    data: {
      title,
      slug,
      organizerId,
      hostName: "Synthetic Host",
      eventType: "CONCERT",
      status: "DRAFT",
      startDate: new Date("2026-12-12T19:30:00.000Z"),
      venueName: "National Theatre",
    },
    select: { id: true, title: true },
  });
  eventIds.push(row.id);
  return row;
}

async function ticketClass(eventId: string, ownerId: string | null, name: string) {
  return prisma.ticket.create({
    data: {
      eventId,
      userId: ownerId,
      name,
      type: "VIP",
      offerClass: "VIP",
      price: 0,
      status: "PENDING",
      inventoryState: "DRAFT",
    },
    select: { id: true, status: true, soldCount: true },
  });
}

async function decodePng(png: Buffer) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

describe("ticket publishing persistence", () => {
  after(async () => {
    if (eventIds.length) {
      await prisma.qrCode.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.ticket.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    if (userIds.length) {
      await prisma.studioProject.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it("keeps revisions and issued snapshots immutable and owner-scoped", async () => {
    const owner = await user(emails[0]);
    const other = await user(emails[1]);
    const event = await eventFor(owner.id, "Phase 3 Accra Night", `phase3-accra-${stamp}`);
    const otherEvent = await eventFor(other.id, "Phase 3 Other Night", `phase3-other-${stamp}`);
    const ownedClass = await ticketClass(event.id, owner.id, "VIP Class");
    const foreignClass = await ticketClass(otherEvent.id, other.id, "Foreign Class");
    const classOnOwnEventForOtherUser = await ticketClass(event.id, other.id, "Borrowed Class");

    const snapshot = createTicketSnapshot("concert", "portrait");
    const draft = await createTicketDraft(owner.id, {
      kind: TICKET_DESIGN_KIND,
      name: "Phase 3 concert",
      snapshot,
      versions: [],
      updatedAt: new Date().toISOString(),
    });

    await assert.rejects(() => publishRevision(other.id, draft.id), (error: unknown) => {
      assert.ok(error instanceof PublishingAccessError);
      assert.equal(error.status, 404);
      return true;
    });

    const first = await publishRevision(owner.id, draft.id);
    assert.equal(first.sequence, 1);
    await assert.rejects(() => getRevision(other.id, first.id), (error: unknown) => {
      assert.ok(error instanceof PublishingAccessError);
      assert.equal(error.status, 404);
      return true;
    });
    await assert.rejects(() => assignRevision(other.id, first.id, otherEvent.id, foreignClass.id), (error: unknown) => {
      assert.ok(error instanceof PublishingAccessError);
      assert.equal(error.status, 404);
      return true;
    });
    await assert.rejects(() => assignRevision(owner.id, first.id, otherEvent.id, foreignClass.id), (error: unknown) => {
      assert.ok(error instanceof PublishingAccessError);
      assert.equal((error as PublishingAccessError).message, "Event not found");
      return true;
    });
    await assert.rejects(() => assignRevision(owner.id, first.id, event.id, foreignClass.id), (error: unknown) => {
      assert.equal((error as PublishingAccessError).message, "Ticket class not found");
      return true;
    });
    await assert.rejects(() => assignRevision(owner.id, first.id, event.id, classOnOwnEventForOtherUser.id), (error: unknown) => {
      assert.equal((error as PublishingAccessError).message, "Ticket class not found");
      return true;
    });

    const assignment = await assignRevision(owner.id, first.id, event.id, ownedClass.id);
    assert.equal(assignment.face.eventBinding.eventTitle, "Phase 3 Accra Night");
    assert.equal(assignment.face.eventBinding.venue, "National Theatre");
    assert.equal(assignment.face.eventBinding.eventDate, "12 Dec 2026");
    assert.equal(assignment.face.version, 1);
    assert.equal(assignment.face.payments, "not-in-this-phase");

    const revisionBeforeIssue = await prisma.studioProject.findUnique({ where: { id: first.id } });
    await assert.rejects(
      () => issueHolderTicket(owner.id, assignment.id, { qrCredential: "ServerIssuedCredential01" }),
      /server-controlled/
    );

    const issued = await issueHolderTicket(owner.id, assignment.id, {});
    assert.equal(issued.variables["{{qr_credential}}"], TICKET_QR_PREVIEW_SENTINEL);
    assert.equal(issued.variables["{{ticket_holder}}"], "Synthetic Holder");
    assert.equal(issued.variables["{{ticket_class}}"], "VIP Class");
    assert.equal(issued.variables["{{event_title}}"], "Phase 3 Accra Night");

    const ticketAfter = await prisma.ticket.findUnique({
      where: { id: ownedClass.id },
      select: { status: true, soldCount: true, qrToken: true },
    });
    assert.equal(ticketAfter?.status, "PENDING");
    assert.equal(ticketAfter?.soldCount, 0);
    const credential = await prisma.qrCode.findUnique({
      where: { id: issued.qrCodeId },
      select: { token: true },
    });
    const token = credential?.token ?? "";
    assert.notEqual(token, ticketAfter?.qrToken);
    const stored = await prisma.studioProject.findUnique({ where: { id: issued.id }, select: { config: true } });
    const storedJson = JSON.stringify(stored?.config ?? {});
    if (!token || storedJson.includes(token)) assert.fail("design JSON must not contain the admission credential");
    const credentialLog = await prisma.eventActivityLog.findFirst({
      where: { entity: "QrCode", entityId: issued.qrCodeId, action: "ticket.credential" },
      select: { details: true },
    });
    assert.equal(JSON.stringify(credentialLog?.details ?? {}).includes(token), false);
    assert.equal(
      credentialLog?.details && typeof credentialLog.details === "object" && !Array.isArray(credentialLog.details)
        ? (credentialLog.details as { designStudio?: unknown }).designStudio
        : null,
      true
    );
    const revisionAfterIssue = await prisma.studioProject.findUnique({ where: { id: first.id } });
    assert.equal(JSON.stringify(revisionAfterIssue?.config), JSON.stringify(revisionBeforeIssue?.config));

    const png = await renderIssuedTicketPng(owner.id, issued.id);
    const decoded = await decodePng(png);
    if (!decoded) assert.fail("issued QR did not decode");
    if (decoded === TICKET_QR_PREVIEW_SENTINEL || decoded.includes(TICKET_QR_PREVIEW_SENTINEL) || !decoded.includes(token)) {
      assert.fail("issued QR must carry the server admission credential and not the preview sentinel");
    }
    const storedAgain = JSON.stringify((await prisma.studioProject.findUnique({ where: { id: issued.id }, select: { config: true } }))?.config ?? {});
    if (storedAgain.includes(token)) assert.fail("rendering must not write the admission credential into the design");

    const opened = await getIssued(owner.id, issued.id);
    const frozenFace = JSON.stringify(opened.face);
    const frozenVariables = JSON.stringify(opened.variables);
    await assert.rejects(() => getIssued(other.id, issued.id), (error: unknown) => {
      assert.ok(error instanceof PublishingAccessError);
      assert.equal(error.status, 404);
      return true;
    });

    const loaded = await getTicketDraft(owner.id, draft.id);
    await updateTicketDraft(owner.id, draft.id, {
      ...loaded.document,
      name: "Phase 3 concert edited",
      snapshot: {
        ...loaded.document.snapshot,
        schema: {
          ...loaded.document.snapshot.schema,
          canvas: { ...loaded.document.snapshot.schema.canvas, background: "#112233" },
        },
      },
    });
    const second = await publishRevision(owner.id, draft.id);
    assert.equal(second.sequence, 2);
    assert.notEqual(second.id, first.id);
    assert.equal(second.snapshot.schema.canvas.background, "#112233");

    const firstAgain = await getRevision(owner.id, first.id);
    assert.equal(JSON.stringify(firstAgain.snapshot), JSON.stringify(first.snapshot));
    assert.notEqual(firstAgain.snapshot.schema.canvas.background, "#112233");
    const issuedAgain = await getIssued(owner.id, issued.id);
    assert.equal(JSON.stringify(issuedAgain.face), frozenFace);
    assert.equal(JSON.stringify(issuedAgain.variables), frozenVariables);

    await prisma.event.update({ where: { id: event.id }, data: { title: "Renamed After Issue" } });
    const issuedAfterRename = await getIssued(owner.id, issued.id);
    assert.equal(issuedAfterRename.face.eventBinding.eventTitle, "Phase 3 Accra Night");

    const drafts = await listTicketDrafts(owner.id, 1, 12);
    assert.equal(drafts.items.some((item) => item.id === draft.id), true);
    assert.equal(drafts.items.some((item) => item.id === first.id || item.id === issued.id), false);
    const draftRow = await prisma.studioProject.findUnique({ where: { id: draft.id }, select: { productType: true, status: true } });
    assert.equal(draftRow?.productType, "TICKET_DESIGN");
    assert.equal(draftRow?.status, "DRAFT");
  });
});
