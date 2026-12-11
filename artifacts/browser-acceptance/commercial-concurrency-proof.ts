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
  console.log(
    JSON.stringify({
      run,
      paid: paid.length,
      rejected: rejected.length,
      soldCount: after?.soldCount ?? null,
      paidOrders: orders,
    })
  );
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});