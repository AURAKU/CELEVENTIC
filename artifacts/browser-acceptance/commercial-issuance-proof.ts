/**
 * Isolated issuance proof. Refuses any database other than /tmp/browser-invite.db.
 * Does not call a payment provider. Prints no tokens or retrieval keys.
 */
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing issuance proof outside /tmp/browser-invite.db");
}

async function main() {
  const { prisma } = await import("@/lib/prisma");
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const { ticketOfferService } = await import("@/services/tickets/ticket-offer.service");
  const run = randomUUID().slice(0, 8);
  const organizer = await prisma.user.create({
    data: { name: `Issue Host ${run}`, email: `issue-${run}@example.test`, status: "ACTIVE" },
  });
  const pkg = await prisma.eventPackage.create({
    data: { name: `Issue pack ${run}`, slug: `issue-pack-${run}`, price: 0, ticketLimit: 6 },
  });
  const event = await prisma.event.create({
    data: {
      slug: `issue-proof-${run}`,
      title: `Issue Proof ${run}`,
      eventType: "CONCERT",
      hostName: "Issue Host",
      startDate: new Date(Date.now() + 5 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
      packageId: pkg.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Gate",
      type: "PAID",
      price: 25,
      currency: "GHS",
      maxQuantity: 4,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const classToken = ticket.qrToken;
  const purchase = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "Kofi Mensah",
    buyerEmail: `kofi-${run}@example.test`,
    quantity: 2,
  });
  const first = await ticketService.confirmPurchase(purchase.order.id);
  const second = await ticketService.confirmPurchase(purchase.order.id);
  const credentialCount = await prisma.qrCode.count({ where: { ticketId: ticket.id, type: "ticket" } });
  const after = await prisma.ticket.findUnique({ where: { id: ticket.id } });
  const ordersBeforeUpgrade = await prisma.ticketOrder.count({ where: { eventId: event.id } });
  await ticketOfferService.setInventoryState(ticket.id, "SOLD_OUT");
  const soldOutRow = await prisma.ticket.findUnique({ where: { id: ticket.id } });
  let soldOutRefused = false;
  try {
    await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Ama Boateng",
      buyerEmail: `ama-${run}@example.test`,
      quantity: 1,
    });
  } catch {
    soldOutRefused = true;
  }
  const afterSoldOut = await prisma.ticket.findUnique({ where: { id: ticket.id } });
  await ticketOfferService.setInventoryState(ticket.id, "ON_SALE");
  const upgraded = await ticketService.updateTicket(ticket.id, { maxQuantity: 6 });
  const serials = (first.credentials ?? []).map((item) => item.serial);
  const secondSerials = (second.credentials ?? []).map((item) => item.serial);
  console.log(
    JSON.stringify({
      slug: event.slug,
      requiresPayment: purchase.requiresPayment,
      firstCount: serials.length,
      distinct: new Set(serials).size,
      sameOnRepeat: serials.join() === secondSerials.join(),
      alreadyPaid: second.alreadyPaid === true,
      credentialCount,
      sold: after?.soldCount,
      tokenStable: after?.qrToken === classToken,
      soldOutState: soldOutRow?.inventoryState,
      soldOutRefused,
      soldUnchanged: afterSoldOut?.soldCount === after?.soldCount,
      upgradedMax: upgraded.maxQuantity,
      upgradedSold: upgraded.soldCount,
      ordersPreserved: ordersBeforeUpgrade === (await prisma.ticketOrder.count({ where: { eventId: event.id } })),
    })
  );
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
