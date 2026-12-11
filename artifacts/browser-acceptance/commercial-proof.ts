import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing commercial proof outside /tmp/browser-invite.db");
}

async function main() {
const prisma = new PrismaClient();
const run = randomUUID().slice(0, 8);
const slug = `commercial-proof-${run}`;

const organizer = await prisma.user.create({
  data: { name: `Commercial Host ${run}`, email: `commercial-${run}@example.test`, status: "ACTIVE" },
});
const pkg = await prisma.eventPackage.create({
  data: {
    name: `Allowance ${run}`,
    slug: `allowance-${run}`,
    price: 0,
    ticketLimit: 4,
  },
});
const event = await prisma.event.create({
  data: {
    slug,
    title: `Commercial Proof ${run}`,
    eventType: "CONCERT",
    hostName: "Commercial Host",
    startDate: new Date(Date.now() + 7 * 86400000),
    status: "PUBLISHED",
    isPublic: true,
    organizerId: organizer.id,
    packageId: pkg.id,
  },
});
const before = await prisma.ticket.create({
  data: {
    eventId: event.id,
    name: "General",
    type: "FREE",
    price: 0,
    maxQuantity: 3,
    status: "PAID",
    inventoryState: "ON_SALE",
    offerClass: "GENERAL_ADMISSION",
  },
});
const classToken = before.qrToken;

async function purchase(quantity: number) {
  const response = await fetch("http://127.0.0.1:3126/api/tickets", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "purchase",
      ticketId: before.id,
      buyerName: "Ama Mensah",
      buyerEmail: `buyer-${quantity}-${run}@example.test`,
      quantity,
    }),
  });
  const body = await response.json();
  return { status: response.status, error: body.error ?? "", requiresPayment: body.data?.requiresPayment ?? null };
}

const page = await fetch(`http://127.0.0.1:3126/api/public/events/${slug}`);
const pageBody = await page.json();
const serialized = JSON.stringify(pageBody);
const first = await purchase(2);
const second = await purchase(2);
const after = await prisma.ticket.findUnique({ where: { id: before.id } });
const credentials = await prisma.qrCode.count({ where: { ticketId: before.id, type: "ticket" } });
const leaked = serialized.includes(classToken) || serialized.includes("qrToken");
console.log(
  JSON.stringify({
    run,
    page: page.status,
    listing: pageBody.data?.listing ?? null,
    remaining: pageBody.data?.tickets?.[0]?.remaining ?? null,
    leaked,
    first: first.status,
    second: second.status,
    secondError: second.error,
    sold: after?.soldCount ?? null,
    tokenStable: after?.qrToken === classToken,
    credentials,
  })
);
await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
