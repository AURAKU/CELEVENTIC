/**
 * Applying a premium Ticket Design Studio template requires the existing entitlement.
 * An organizer without it is refused. An organizer who already has it may apply it.
 * No price, fee, or purchase product is created here.
 *
 * DATABASE_URL=file:/tmp/ticket-template-entitlement.db \
 *   npx tsx --test --test-concurrency=1 src/services/ticketing-studio/__tests__/template-apply-entitlement.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createTicketSnapshot, TICKET_DESIGN_KIND } from "@/lib/ticketing-studio/model";
import { writeIssuanceEntitled } from "@/lib/tickets/sales-activation";
import { createTicketDraft } from "@/services/ticketing-studio/draft.service";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes("/tmp/ticket-template-entitlement.db")) {
  throw new Error("Refusing to run outside /tmp/ticket-template-entitlement.db");
}

const stamp = randomUUID();
const refusedId = `template-apply-refused-${stamp}`;
const allowedId = `template-apply-allowed-${stamp}`;
const premiumId = "elite-noir-crest";

function premiumDocument(name: string) {
  return {
    kind: TICKET_DESIGN_KIND,
    name,
    snapshot: createTicketSnapshot(premiumId, "portrait"),
    versions: [],
    updatedAt: new Date().toISOString(),
  };
}

describe("premium template apply entitlement", { concurrency: 1 }, () => {
  let eventId = "";
  let allowedDraftId = "";

  after(async () => {
    if (allowedDraftId) await prisma.studioProject.deleteMany({ where: { id: allowedDraftId } });
    await prisma.studioProject.deleteMany({ where: { userId: { in: [refusedId, allowedId] } } });
    if (eventId) {
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [refusedId, allowedId] } } });
    await prisma.$disconnect();
  });

  it("refuses a premium template without entitlement and applies it when the organizer already has one", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-template-entitlement.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const now = new Date();
    await prisma.user.create({ data: { id: refusedId, name: "Refused organizer", updatedAt: now } });
    await prisma.user.create({ data: { id: allowedId, name: "Entitled organizer", updatedAt: now } });

    await assert.rejects(
      () => createTicketDraft(refusedId, premiumDocument("Refused premium")),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /template purchase or an event package/);
        return true;
      }
    );
    const refusedRows = await prisma.studioProject.count({ where: { userId: refusedId } });
    assert.equal(refusedRows, 0);

    const event = await prisma.event.create({
      data: {
        slug: `template-apply-${stamp}`,
        title: "Template apply",
        eventType: "CONCERT",
        hostName: "Entitled organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId: allowedId,
      },
    });
    eventId = event.id;
    await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "Issuance allowance",
        eligibilityJson: writeIssuanceEntitled("{}", true),
      },
    });

    const applied = await createTicketDraft(allowedId, premiumDocument("Allowed premium"));
    allowedDraftId = applied.id;
    assert.equal(applied.document.snapshot.templateKind, premiumId);
    const stored = await prisma.studioProject.findUnique({
      where: { id: applied.id },
      select: { userId: true, productType: true },
    });
    assert.equal(stored?.userId, allowedId);
    assert.equal(stored?.productType, "TICKET_DESIGN");
  });
});
