/**
 * Isolated admission load check. Not an advertised capacity.
 * Default target is 100. A larger target stops at 10,000.
 * Refuses every database except /tmp/ticket-load-<target>.db.
 */
const target = Number(process.env.ADMISSION_LOAD_TARGET ?? "100");
if (!Number.isInteger(target) || target < 1 || target > 10000) {
  throw new Error("ADMISSION_LOAD_TARGET must be an integer from 1 to 10000");
}
const concurrency = Number(process.env.ADMISSION_LOAD_CONCURRENCY ?? "4");
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 4) {
  throw new Error("ADMISSION_LOAD_CONCURRENCY must be an integer from 1 to 4");
}
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes(`/tmp/ticket-load-${target}.db`)) {
  throw new Error(`refusing load check outside /tmp/ticket-load-${target}.db`);
}

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index;
      index += 1;
      await run(items[current] as T);
    }
  }
  await Promise.all(Array.from({ length: size }, () => worker()));
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const { randomUUID } = await import("node:crypto");
  const prisma = new PrismaClient();
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const run = randomUUID().slice(0, 8);
  const started = Date.now();
  const organizer = await prisma.user.create({
    data: { name: `Load Host ${run}`, email: `load-${run}@example.test`, status: "ACTIVE" },
  });
  const event = await prisma.event.create({
    data: {
      slug: `load-100-${run}`,
      title: `Load ${run}`,
      eventType: "CONCERT",
      hostName: "Load Host",
      startDate: new Date(Date.now() + 3 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Admission",
      type: "FREE",
      price: 0,
      maxQuantity: target,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });

  let succeeded = 0;
  let failed = 0;
  await pool(Array.from({ length: target }, (_, n) => n), concurrency, async (n) => {
    try {
      await ticketService.purchaseTicket({
        ticketId: ticket.id,
        buyerName: `Guest ${n} ${run}`,
        buyerEmail: `guest-${n}-${run}@example.test`,
        quantity: 1,
      });
      succeeded += 1;
    } catch {
      failed += 1;
    }
  });

  const overflow = await Promise.allSettled(
    Array.from({ length: 8 }, (_, n) =>
      ticketService.purchaseTicket({
        ticketId: ticket.id,
        buyerName: `Overflow ${n}`,
        buyerEmail: `overflow-${n}-${run}@example.test`,
        quantity: 1,
      })
    )
  );
  const overflowPaid = overflow.filter((item) => item.status === "fulfilled").length;
  const after = await prisma.ticket.findUnique({ where: { id: ticket.id } });
  const orders = await prisma.ticketOrder.count({ where: { eventId: event.id, status: "PAID" } });
  const issued = await prisma.eventActivityLog.findMany({
    where: { eventId: event.id, action: "ticket.issued" },
    select: { details: true },
  });
  const credentialCount = issued.reduce((sum, log) => {
    const details = log.details;
    if (!details || typeof details !== "object" || Array.isArray(details)) return sum;
    const credentials = (details as { credentials?: unknown }).credentials;
    return sum + (Array.isArray(credentials) ? credentials.length : 0);
  }, 0);
  const elapsedMs = Date.now() - started;
  const heapMb = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
  const ok =
    succeeded === target &&
    failed === 0 &&
    overflowPaid === 0 &&
    after?.soldCount === target &&
    orders === target &&
    credentialCount === target;

  console.log(
    JSON.stringify({
      target,
      run,
      succeeded,
      failed,
      overflowPaid,
      soldCount: after?.soldCount ?? null,
      paidOrders: orders,
      credentialCount,
      elapsedMs,
      heapMb,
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
