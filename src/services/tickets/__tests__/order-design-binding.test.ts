import "@/lib/testing/isolated-sqlite/marks/ticket-journey";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";
import { createTicketSnapshot, TICKET_DESIGN_KIND } from "@/lib/ticketing-studio/model";
import { createTicketDraft } from "@/services/ticketing-studio/draft.service";
import {
  assignRevision,
  publishRevision,
} from "@/services/ticketing-publishing/publishing.service";
import { issueOrderCredentials } from "@/services/tickets/ticket-issuance";
import {
  loadStampedOrderDesign,
  lookupActiveDesignStamp,
} from "@/services/tickets/order-design-binding";
import { isTicketDesignPreviewPayload } from "@/lib/ticketing-studio/model";

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
delete process.env.RESEND_API_KEY;

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-journey.db");

const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
let prisma: Prisma;
let ownerId = "";
let strangerId = "";
let eventId = "";
let ticketId = "";
let revisionId = "";

async function loadPrisma(): Promise<Prisma> {
  if (!prisma) ({ prisma } = await import("../../../lib/prisma"));
  return prisma;
}

before(async () => {
  const db = await loadPrisma();
  const owner = await db.user.create({
    data: {
      name: `Design Host ${RUN}`,
      email: `design-host-${RUN}@example.test`,
      role: "ORGANIZER",
      status: "ACTIVE",
      isVerified: true,
    },
  });
  const stranger = await db.user.create({
    data: {
      name: `Design Stranger ${RUN}`,
      email: `design-stranger-${RUN}@example.test`,
      role: "ORGANIZER",
      status: "ACTIVE",
      isVerified: true,
    },
  });
  ownerId = owner.id;
  strangerId = stranger.id;
  const event = await db.event.create({
    data: {
      slug: `design-bind-${RUN}`,
      title: `Design Bind ${RUN}`,
      eventType: "CONCERT",
      hostName: "Design Host",
      venueName: "National Theatre",
      startDate: new Date(Date.now() + 14 * 24 * 60 * 60_000),
      status: "PUBLISHED",
      organizerId: ownerId,
    },
  });
  eventId = event.id;
  const ticket = await db.ticket.create({
    data: {
      eventId,
      userId: ownerId,
      name: "VIP",
      offerClass: "VIP",
      price: "0",
      status: "PAID",
      inventoryState: "ON_SALE",
      maxQuantity: 10,
    },
  });
  ticketId = ticket.id;
});

after(async () => {
  const db = await loadPrisma();
  if (eventId) {
    await db.eventActivityLog.deleteMany({ where: { eventId } }).catch(() => {});
    await db.qrCode.deleteMany({ where: { eventId } }).catch(() => {});
    await db.ticketOrder.deleteMany({ where: { eventId } }).catch(() => {});
    await db.ticket.deleteMany({ where: { eventId } }).catch(() => {});
    await db.event.deleteMany({ where: { id: eventId } }).catch(() => {});
  }
  await db.studioProject.deleteMany({ where: { userId: { in: [ownerId, strangerId] } } }).catch(() => {});
  await db.user.deleteMany({ where: { id: { in: [ownerId, strangerId] } } }).catch(() => {});
  await db.$disconnect();
});

describe("order design binding", () => {
  it("stamps immutable revision on issuance and ignores later draft edits", async () => {
    const snapshot = createTicketSnapshot("concert", "portrait");
    const artwork = snapshot.schema.blocks.find((b) => b.key === "artwork" || b.type === "image");
    assert.ok(artwork);
    artwork!.content = `https://example.test/a01-custom-${RUN}.png`;

    const draft = await createTicketDraft(ownerId, {
      kind: TICKET_DESIGN_KIND,
      name: `A01 design ${RUN}`,
      snapshot,
      versions: [],
      updatedAt: new Date().toISOString(),
    });
    const published = await publishRevision(ownerId, draft.id);
    revisionId = published.id;
    await assignRevision(ownerId, published.id, eventId, ticketId);

    const stamp = await lookupActiveDesignStamp(await loadPrisma(), eventId, ticketId);
    assert.ok(stamp);
    assert.equal(stamp!.designRevisionId, published.id);

    const order = await (await loadPrisma()).ticketOrder.create({
      data: {
        eventId,
        ticketId,
        userId: ownerId,
        buyerName: "Ama Mensah",
        quantity: 1,
        totalAmount: "0",
        status: "PAID",
      },
    });
    const credentials = await issueOrderCredentials({
      id: order.id,
      eventId,
      ticketId,
      quantity: 1,
    });
    assert.equal(credentials.length, 1);

    const design = await loadStampedOrderDesign(eventId, order.id, ticketId);
    assert.ok(design);
    assert.equal(design!.revisionId, published.id);
    assert.ok(design!.blocks.some((b) => b.content?.includes(`a01-custom-${RUN}`)));

    // Later draft edit + new revision must not rewrite the issued stamp.
    const edited = structuredClone(snapshot);
    const editedArt = edited.schema.blocks.find((b) => b.key === "artwork" || b.type === "image");
    assert.ok(editedArt);
    editedArt!.content = `https://example.test/CHANGED-AFTER-ISSUE-${RUN}.png`;
    const { updateTicketDraft } = await import("@/services/ticketing-studio/draft.service");
    await updateTicketDraft(ownerId, draft.id, {
      kind: TICKET_DESIGN_KIND,
      name: `A01 design ${RUN}`,
      snapshot: edited,
      versions: [],
      updatedAt: new Date().toISOString(),
    });
    const second = await publishRevision(ownerId, draft.id);
    await assignRevision(ownerId, second.id, eventId, ticketId);

    const still = await loadStampedOrderDesign(eventId, order.id, ticketId);
    assert.ok(still);
    assert.equal(still!.revisionId, published.id);
    assert.ok(still!.blocks.some((b) => b.content?.includes(`a01-custom-${RUN}`)));
    assert.ok(!still!.blocks.some((b) => b.content?.includes(`CHANGED-AFTER-ISSUE`)));
  });

  it("leaves legacy unstamped orders without a design remapping", async () => {
    const db = await loadPrisma();
    const legacy = await db.ticketOrder.create({
      data: {
        eventId,
        ticketId,
        userId: ownerId,
        buyerName: "Legacy Guest",
        quantity: 1,
        totalAmount: "0",
        status: "PAID",
      },
    });
    await db.eventActivityLog.create({
      data: {
        eventId,
        action: "ticket.issued",
        entity: "TicketOrder",
        entityId: legacy.id,
        details: {
          credentials: [{ qrCodeId: `legacy-qr-${RUN}`, serial: `LEGACY-${RUN}` }],
        },
      },
    });
    const design = await loadStampedOrderDesign(eventId, legacy.id, ticketId);
    assert.equal(design, null);
  });

  it("rejects cross-organizer revision access via assignment ownership", async () => {
    await assert.rejects(
      () => assignRevision(strangerId, revisionId, eventId, ticketId),
      /not found|Revision/i
    );
    assert.equal(isTicketDesignPreviewPayload("celeventic-ticket-design-preview"), true);
  });
});
