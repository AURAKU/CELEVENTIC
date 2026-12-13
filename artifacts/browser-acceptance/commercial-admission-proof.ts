/**
 * Commercial admission on issued credentials.
 * Valid entry, duplicate entry, refund revocation, and transfer replacement.
 * Refuses any database other than /tmp/browser-invite.db. Prints no tokens.
 */
import fs from "node:fs";
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing admission proof outside /tmp/browser-invite.db");
}

async function main() {
  const { prisma } = await import("@/lib/prisma");
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const { qrService } = await import("@/services/qr/qr.service");
  const { loadOrderCredentials } = await import("@/services/tickets/ticket-issuance");
  const run = randomUUID().slice(0, 8);

  const organizer = await prisma.user.create({
    data: { name: `Admit Host ${run}`, email: `admit-${run}@example.test`, status: "ACTIVE" },
  });
  const pkg = await prisma.eventPackage.create({
    data: { name: `Admit Pack ${run}`, slug: `admit-pack-${run}`, price: 0, ticketLimit: 40 },
  });
  const event = await prisma.event.create({
    data: {
      slug: `admit-${run}`,
      title: `Admit ${run}`,
      eventType: "CONCERT",
      hostName: "Admit Host",
      startDate: new Date(Date.now() + 5 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
      packageId: pkg.id,
    },
  });
  const other = await prisma.event.create({
    data: {
      slug: `admit-other-${run}`,
      title: `Other ${run}`,
      eventType: "CONCERT",
      hostName: "Admit Host",
      startDate: new Date(Date.now() + 5 * 86400000),
      status: "PUBLISHED",
      organizerId: organizer.id,
    },
  });
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "GA",
      type: "FREE",
      price: 0,
      maxQuantity: 10,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });

  const first = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "First Guest",
    buyerEmail: `first-${run}@example.test`,
    quantity: 2,
  });
  const second = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "Second Guest",
    buyerEmail: `second-${run}@example.test`,
    quantity: 1,
  });
  const rows = await prisma.qrCode.findMany({
    where: { ticketId: ticket.id, type: "ticket", isRevoked: false },
    select: { id: true, token: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row.token]));
  const firstCreds = await loadOrderCredentials(event.id, first.order.id);
  const tokens = firstCreds.map((row) => byId.get(row.qrCodeId)).filter((token): token is string => Boolean(token));
  const classToken = (await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } })).qrToken;

  const admitted = await qrService.checkInQr(tokens[0], event.id, organizer.id, "Gate A");
  const repeat = await qrService.checkInQr(tokens[0], event.id, organizer.id, "Gate A");
  const [raceA, raceB] = await Promise.all([
    qrService.checkInQr(tokens[1], event.id, organizer.id, "Gate A"),
    qrService.checkInQr(tokens[1], event.id, organizer.id, "Gate A"),
  ]);
  const wrongEvent = await qrService.checkInQr(tokens[1], other.id, organizer.id, "Gate B");
  const classScan = await qrService.checkInQr(classToken, event.id, organizer.id, "Gate A");
  let refundAfterAdmit = "";
  try {
    await ticketService.refundOrder(first.order.id);
  } catch (error) {
    refundAfterAdmit = error instanceof Error ? error.message : "failed";
  }

  const beforeRefund = await loadOrderCredentials(event.id, second.order.id);
  const refunded = await ticketService.refundOrder(second.order.id);
  const refundedToken = byId.get(beforeRefund[0]?.qrCodeId ?? "");
  const refundScan = refundedToken
    ? await qrService.checkInQr(refundedToken, event.id, organizer.id, "Gate A")
    : null;
  const afterRefund = await loadOrderCredentials(event.id, second.order.id);

  const transferOrder = await ticketService.purchaseTicket({
    ticketId: ticket.id,
    buyerName: "Transfer Guest",
    buyerEmail: `transfer-${run}@example.test`,
    quantity: 1,
  });
  const beforeTransfer = await loadOrderCredentials(event.id, transferOrder.order.id);
  const oldToken = (
    await prisma.qrCode.findUnique({ where: { id: beforeTransfer[0].qrCodeId }, select: { token: true } })
  )?.token;
  await ticketService.transferOrder(transferOrder.order.id, { buyerName: "New Holder" });
  const afterTransfer = await loadOrderCredentials(event.id, transferOrder.order.id);
  const oldScan = oldToken ? await qrService.checkInQr(oldToken, event.id, organizer.id, "Gate A") : null;
  const newToken = (
    await prisma.qrCode.findUnique({
      where: { id: afterTransfer[0]?.qrCodeId ?? "" },
      select: { token: true, isRevoked: true },
    })
  )?.token;
  const newScan = newToken ? await qrService.checkInQr(newToken, event.id, organizer.id, "Gate A") : null;
  const validScans = await prisma.qrScan.count({
    where: { qrCodeId: { in: tokens.map((token) => rows.find((row) => row.token === token)?.id).filter(Boolean) as string[] }, result: "VALID" },
  });

  const checks = {
    twoDistinctCredentials: new Set(firstCreds.map((row) => row.serial)).size === 2 && tokens.length === 2,
    firstAdmit: admitted.result === "VALID",
    duplicateRejected: repeat.result === "ALREADY_USED",
    concurrentOneAdmit: [raceA.result, raceB.result].filter((result) => result === "VALID").length === 1,
    wrongEventRejected: wrongEvent.result === "WRONG_EVENT",
    classTokenRejected: classScan.result !== "VALID",
    admittedOrderNotRefunded: /admitted/i.test(refundAfterAdmit),
    refundRevokes: refunded.status === "REFUNDED" && refundScan?.status === "revoked" && afterRefund.length === 0,
    transferReplaces:
      oldScan?.status === "revoked" &&
      newScan?.result === "VALID" &&
      afterTransfer[0]?.qrCodeId !== beforeTransfer[0]?.qrCodeId,
    oneValidScanPerCredential: validScans === 2,
  };
  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
  const summary = { run, slug: event.slug, checks, failed };
  const path = `/tmp/browser-acceptance/commercial-admission-${run}.json`;
  fs.mkdirSync("/tmp/browser-acceptance", { recursive: true });
  fs.writeFileSync(path, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ok: failed.length === 0, run, failed, path }));
  await prisma.$disconnect();
  if (failed.length > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
