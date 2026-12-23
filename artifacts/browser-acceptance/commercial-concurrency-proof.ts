/**
 * Two buyers racing for the last seat. Refuses any DB other than /tmp/browser-invite.db.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing concurrency proof outside /tmp/browser-invite.db");
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const { randomUUID } = await import("node:crypto");
  const prisma = new PrismaClient();
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const run = randomUUID().slice(0, 8);
  const organizer = await prisma.user.create({
    data: { name: `Race Host ${run}`, email: `race-${run}@example.test`, status: "ACTIVE" },
  });
  const event = await prisma.event.create({
    data: {
      slug: `race-proof-${run}`,
      title: `Race ${run}`,
      eventType: "CONCERT",
      hostName: "Race Host",
      startDate: new Date(Date.now() + 3 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Single",
      type: "FREE",
      price: 0,
      maxQuantity: 1,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const attempts = await Promise.allSettled([
    ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Buyer A",
      buyerEmail: `a-${run}@example.test`,
      quantity: 1,
    }),
    ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Buyer B",
      buyerEmail: `b-${run}@example.test`,
      quantity: 1,
    }),
  ]);
  const paid = attempts.filter((item) => item.status === "fulfilled");
  const rejected = attempts.filter((item) => item.status === "rejected");
  const after = await prisma.ticket.findUnique({ where: { id: ticket.id } });
  const orders = await prisma.ticketOrder.count({ where: { eventId: event.id, status: "PAID" } });
  const priced = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Priced",
      type: "PAID",
      price: 20,
      maxQuantity: 5,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const reserved = await ticketService.purchaseTicket({
    ticketId: priced.id,
    buyerName: "Buyer C",
    buyerEmail: `c-${run}@example.test`,
    quantity: 2,
  });
  const confirmations = await Promise.allSettled([
    ticketService.confirmPurchase(reserved.order.id),
    ticketService.confirmPurchase(reserved.order.id),
  ]);
  const confirmed = confirmations.filter((item) => item.status === "fulfilled").length;
  const issued = await prisma.eventActivityLog.findMany({
    where: { eventId: event.id, action: "ticket.issued", entityId: reserved.order.id },
  });
  const credentialCount = issued.reduce((sum, log) => {
    const details = log.details;
    if (!details || typeof details !== "object" || Array.isArray(details)) return sum;
    const credentials = (details as { credentials?: unknown }).credentials;
    return sum + (Array.isArray(credentials) ? credentials.length : 0);
  }, 0);

  const ok =
    paid.length === 1 &&
    rejected.length === 1 &&
    after?.soldCount === 1 &&
    orders === 1 &&
    confirmed === 2 &&
    credentialCount === 2;

  console.log(
    JSON.stringify({
      run,
      paid: paid.length,
      rejected: rejected.length,
      soldCount: after?.soldCount ?? null,
      paidOrders: orders,
      confirmations: confirmed,
      credentialCount,
      ok,
    })
  );
  await prisma.$disconnect();
  if (!ok) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});