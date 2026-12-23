/**
 * Proves guest retrieval with key without printing the key or tokens.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing retrieval proof outside /tmp/browser-invite.db");
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const { randomUUID } = await import("node:crypto");
  const prisma = new PrismaClient();
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const run = randomUUID().slice(0, 8);
  const organizer = await prisma.user.create({
    data: { name: `Retrieve Host ${run}`, email: `retrieve-${run}@example.test`, status: "ACTIVE" },
  });
  const event = await prisma.event.create({
    data: {
      slug: `retrieve-proof-${run}`,
      title: `Retrieve ${run}`,
      eventType: "CONCERT",
      hostName: "Retrieve Host",
      startDate: new Date(Date.now() + 4 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Free",
      type: "FREE",
      price: 0,
      maxQuantity: 10,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const purchase = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "Guest",
    buyerEmail: `guest-${run}@example.test`,
    quantity: 2,
  });
  const key = purchase.retrievalKey;
  if (!key) throw new Error("missing retrieval key on purchase response");
  const denied = await fetch(`http://127.0.0.1:3126/api/tickets/orders/${purchase.order.id}/credentials`);
  const allowed = await fetch(
    `http://127.0.0.1:3126/api/tickets/orders/${purchase.order.id}/credentials?key=${encodeURIComponent(key)}`
  );
  const body = await allowed.json();
  const second = await fetch(
    `http://127.0.0.1:3126/api/tickets/orders/${purchase.order.id}/credentials?key=${encodeURIComponent(key)}`
  );
  const body2 = await second.json();
  console.log(
    JSON.stringify({
      slug: event.slug,
      denied: denied.status,
      allowed: allowed.status,
      credentialCount: body.data?.credentials?.length ?? 0,
      serialsDistinct:
        new Set((body.data?.credentials ?? []).map((row: { serial: string }) => row.serial)).size ===
        (body.data?.credentials?.length ?? 0),
      secondSameCount: (body2.data?.credentials?.length ?? 0) === (body.data?.credentials?.length ?? 0),
      keyReturnedInPurchase: typeof key === "string" && key.length > 16,
    })
  );
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});