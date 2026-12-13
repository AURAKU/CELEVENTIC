/**
 * Paid ticket settlement through signed Paystack webhook (sandbox secret only).
 * Refuses any DB other than /tmp/browser-invite.db.
 */
import crypto from "node:crypto";

const databaseUrl = process.env.DATABASE_URL ?? "";
const secret = process.env.PAYSTACK_SECRET_KEY ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing paid webhook proof outside /tmp/browser-invite.db");
}
if (!secret || secret.startsWith("sk_live")) {
  throw new Error("refusing paid webhook proof without sandbox Paystack secret");
}

function sign(raw: string) {
  return crypto.createHmac("sha512", secret).update(raw).digest("hex");
}

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const { randomUUID } = await import("node:crypto");
  const prisma = new PrismaClient();
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const run = randomUUID().slice(0, 8);
  const organizer = await prisma.user.create({
    data: { name: `Webhook Host ${run}`, email: `wh-${run}@example.test`, status: "ACTIVE" },
  });
  const pkg = await prisma.eventPackage.create({
    data: { name: `WH Pack ${run}`, slug: `wh-pack-${run}`, price: 0, ticketLimit: 50 },
  });
  const event = await prisma.event.create({
    data: {
      slug: `paid-webhook-${run}`,
      title: `Paid Webhook ${run}`,
      eventType: "CONCERT",
      hostName: "Webhook Host",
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
      name: "Paid",
      type: "PAID",
      price: 25,
      currency: "GHS",
      maxQuantity: 10,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const reserve = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "Paid Guest",
    buyerEmail: `paid-wh-${run}@example.test`,
    quantity: 2,
  });
  assertPayment(reserve.requiresPayment === true);
  const reference = `wh-${run}`;
  const amountMinor = Math.round(Number(reserve.totalAmount) * 100);
  await prisma.payment.create({
    data: {
      reference,
      provider: "PAYSTACK",
      purpose: "TICKET_PURCHASE",
      amount: reserve.totalAmount,
      currency: "GHS",
      baseCurrency: "GHS",
      baseAmount: reserve.totalAmount,
      ticketOrderId: reserve.order.id,
      status: "PENDING",
    },
  });
  const raw = JSON.stringify({
    event: "charge.success",
    data: { reference, amount: amountMinor, currency: "GHS", status: "success" },
  });
  const { POST } = await import("@/app/api/payments/webhook/route");
  const first = await POST(
    new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
      method: "POST",
      headers: { "content-type": "application/json", "x-paystack-signature": sign(raw) },
      body: raw,
    })
  );
  const second = await POST(
    new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
      method: "POST",
      headers: { "content-type": "application/json", "x-paystack-signature": sign(raw) },
      body: raw,
    })
  );
  const order = await prisma.ticketOrder.findUnique({ where: { id: reserve.order.id } });
  const creds = await prisma.qrCode.count({ where: { ticketId: ticket.id, type: "ticket" } });
  const payments = await prisma.payment.count({ where: { ticketOrderId: reserve.order.id, status: "SUCCESSFUL" } });
  console.log(
    JSON.stringify({
      slug: event.slug,
      firstWebhook: first.status,
      secondWebhook: second.status,
      orderStatus: order?.status,
      credentials: creds,
      successfulPayments: payments,
    })
  );
  await prisma.$disconnect();
}

function assertPayment(ok: boolean) {
  if (!ok) throw new Error("expected paid reservation");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});