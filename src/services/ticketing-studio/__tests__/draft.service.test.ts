import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { createTicketSnapshot, TICKET_DESIGN_KIND } from "@/lib/ticketing-studio/model";
import { createTicketDraft, DraftAccessError, getTicketDraft, listTicketDrafts, updateTicketDraft } from "../draft.service";

const stamp = Date.now().toString(36);
const emails = [`ticket-studio-a-${stamp}@example.test`, `ticket-studio-b-${stamp}@example.test`];
const createdIds: string[] = [];

async function user(email: string) {
  return prisma.user.create({
    data: { name: "Ticket Studio Synthetic", email, status: "ACTIVE", isVerified: true, role: "ORGANIZER" },
    select: { id: true },
  });
}

describe("ticket draft ownership", () => {
  after(async () => {
    await prisma.studioProject.deleteMany({ where: { id: { in: createdIds } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it("paginates an owner's drafts and hides them from another user", async () => {
    const owner = await user(emails[0]);
    const other = await user(emails[1]);
    const snapshot = createTicketSnapshot("concert", "landscape");
    const created = await createTicketDraft(owner.id, {
      kind: TICKET_DESIGN_KIND,
      name: "Synthetic concert",
      snapshot,
      versions: [],
      updatedAt: new Date().toISOString(),
    });
    createdIds.push(created.id);

    const page = await listTicketDrafts(owner.id, 1, 1);
    assert.equal(page.items.some((item) => item.id === created.id), true);
    assert.equal(page.limit, 1);

    const loaded = await getTicketDraft(owner.id, created.id);
    assert.equal(loaded.document.snapshot.templateKind, "concert");
    assert.equal(JSON.stringify(loaded.document).includes("ticketOrderId"), false);

    await assert.rejects(() => getTicketDraft(other.id, created.id), (error: unknown) => {
      assert.ok(error instanceof DraftAccessError);
      assert.equal(error.status, 404);
      return true;
    });

    const updated = await updateTicketDraft(owner.id, created.id, {
      ...loaded.document,
      name: "Synthetic concert revised",
      snapshot: { ...loaded.document.snapshot, templateKind: "vip" },
    });
    assert.equal(updated.name, "Synthetic concert revised");
    const stored = await prisma.studioProject.findUnique({ where: { id: created.id }, select: { userId: true, productType: true } });
    assert.equal(stored?.userId, owner.id);
    assert.equal(stored?.productType, "TICKET_DESIGN");
  });
});
