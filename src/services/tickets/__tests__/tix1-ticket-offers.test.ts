import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { ticketOfferService } from "@/services/tickets/ticket-offer.service";
import { writeIssuanceEntitled } from "@/lib/tickets/sales-activation";

describe("TIX-1 ticket offers", () => {
  it("creates typed offers, publishes inventory, blocks sold-to-draft", async () => {
    let event: { id: string } | null = null;
    try {
      event = await prisma.event.findFirst({
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!event) {
      assert.ok(true, "skipped — no events");
      return;
    }

    const offer = await ticketOfferService.createOffer({
      eventId: event.id,
      name: `VIP Early ${Date.now()}`,
      offerClass: "EARLY_BIRD",
      price: 150,
      maxQuantity: 10,
      maxPerOrder: 4,
    });
    assert.equal(offer.inventoryState, "DRAFT");
    assert.equal(offer.offerClass, "EARLY_BIRD");

    await prisma.ticket.update({
      where: { id: offer.id },
      data: { eligibilityJson: writeIssuanceEntitled(offer.eligibilityJson, true) },
    });

    const onSale = await ticketOfferService.setInventoryState(offer.id, "ON_SALE");
    assert.equal(onSale.inventoryState, "ON_SALE");
    assert.equal(onSale.status, "PAID");

    ticketOfferService.assertPurchasable(onSale, 2);

    assert.throws(
      () => ticketOfferService.assertPurchasable(onSale, 5),
      /Maximum 4/
    );

    // Simulate sold inventory then refuse DRAFT revert
    await prisma.ticket.update({
      where: { id: offer.id },
      data: { soldCount: 1 },
    });
    await assert.rejects(
      () => ticketOfferService.setInventoryState(offer.id, "DRAFT"),
      /Cannot revert sold inventory/
    );

    await ticketOfferService.setInventoryState(offer.id, "CLOSED");
    const listed = await ticketOfferService.listEventOffers(event.id);
    assert.ok(listed.some((o) => o.id === offer.id && o.offerClass === "EARLY_BIRD"));
  });
});
