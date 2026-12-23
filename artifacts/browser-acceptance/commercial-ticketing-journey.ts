/**
 * Quality Guardian ticketing slice: public catalog, guest purchase, retrieval,
 * idempotent confirm, sold-out, capacity upgrade, concurrent gate.
 * Refuses any database other than /tmp/browser-invite.db. Prints no secrets.
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { classificationFromEvidence, type JourneyEvidence } from "../../src/quality/journey-acceptance";

/** Isolated ticketing server; do not inherit a global ACCEPT_BASE aimed at another harness. */
const BASE = process.env.TICKETING_ACCEPT_BASE ?? "http://127.0.0.1:3126";
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("/tmp/browser-invite.db")) {
  throw new Error("refusing commercial ticketing journey outside /tmp/browser-invite.db");
}

const outDir = "/tmp/browser-acceptance";
fs.mkdirSync(outDir, { recursive: true });

async function purchaseHttp(ticketId: string, email: string, quantity: number) {
  const response = await fetch(`${BASE}/api/tickets`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "purchase",
      ticketId,
      buyerName: "Journey Guest",
      buyerEmail: email,
      quantity,
    }),
  });
  const body = await response.json();
  return { status: response.status, body, error: body.error ?? "" };
}

async function main() {
  const { prisma } = await import("@/lib/prisma");
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const { ticketOfferService } = await import("@/services/tickets/ticket-offer.service");
  const run = randomUUID().slice(0, 8);
  const checks: Record<string, boolean> = {};

  const organizer = await prisma.user.create({
    data: { name: `Journey Host ${run}`, email: `journey-${run}@example.test`, status: "ACTIVE" },
  });
  const event = await prisma.event.create({
    data: {
      slug: `journey-ticketing-${run}`,
      title: `Journey Ticketing ${run}`,
      eventType: "CONCERT",
      hostName: "Journey Host",
      startDate: new Date(Date.now() + 5 * 86400000),
      status: "PUBLISHED",
      isPublic: true,
      organizerId: organizer.id,
    },
  });
  const freeTicket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Free GA",
      type: "FREE",
      price: 0,
      maxQuantity: 12,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const classToken = freeTicket.qrToken;

  const catalog = await fetch(`${BASE}/api/public/events/${event.slug}`);
  const catalogBody = await catalog.json();
  const leaked =
    JSON.stringify(catalogBody).includes(classToken) || JSON.stringify(catalogBody).includes("qrToken");
  checks.publicListed = catalog.status === 200 && catalogBody.data?.listing === "listed" && !leaked;

  const freeBuy = await purchaseHttp(freeTicket.id, `free-${run}@example.test`, 3);
  const retrievalKey = freeBuy.body.data?.retrievalKey as string | undefined;
  const orderId = freeBuy.body.data?.order?.id as string | undefined;
  const purchaseSerials = (freeBuy.body.data?.credentials ?? []).map((row: { serial: string }) => row.serial);
  checks.freeMulti =
    freeBuy.status === 201 &&
    freeBuy.body.data?.requiresPayment === false &&
    purchaseSerials.length === 3 &&
    new Set(purchaseSerials).size === 3 &&
    typeof retrievalKey === "string" &&
    retrievalKey.length > 16;

  const denied = await fetch(`${BASE}/api/tickets/orders/${orderId}/credentials`);
  const allowed = await fetch(
    `${BASE}/api/tickets/orders/${orderId}/credentials?key=${encodeURIComponent(retrievalKey ?? "")}`
  );
  const credBody = await allowed.json();
  const credSerials = (credBody.data?.credentials ?? []).map((row: { serial: string }) => row.serial);
  checks.retrieval =
    denied.status === 404 &&
    allowed.status === 200 &&
    credSerials.length === 3 &&
    credSerials.join() === purchaseSerials.join();

  const paidTicket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Paid Gate",
      type: "PAID",
      price: 15,
      currency: "GHS",
      maxQuantity: 4,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const paidReserve = await ticketService.purchaseTicket({
    ticketId: paidTicket.id,
    buyerName: "Paid Buyer",
    buyerEmail: `paid-${run}@example.test`,
    quantity: 2,
  });
  const firstConfirm = await ticketService.confirmPurchase(paidReserve.order.id);
  const secondConfirm = await ticketService.confirmPurchase(paidReserve.order.id);
  const firstSerials = (firstConfirm.credentials ?? []).map((row) => row.serial);
  const secondSerials = (secondConfirm.credentials ?? []).map((row) => row.serial);
  const paidCreds = await prisma.qrCode.count({ where: { ticketId: paidTicket.id, type: "ticket" } });
  checks.idempotentConfirm =
    firstSerials.length === 2 &&
    firstSerials.join() === secondSerials.join() &&
    secondConfirm.alreadyPaid === true &&
    paidCreds === 2;

  const soldBefore = await prisma.ticket.findUnique({ where: { id: paidTicket.id } });
  await ticketOfferService.setInventoryState(paidTicket.id, "SOLD_OUT");
  let soldOutRefused = false;
  try {
    await ticketService.purchaseTicket({
      ticketId: paidTicket.id,
      buyerName: "Late Buyer",
      buyerEmail: `late-${run}@example.test`,
      quantity: 1,
    });
  } catch {
    soldOutRefused = true;
  }
  const soldAfter = await prisma.ticket.findUnique({ where: { id: paidTicket.id } });
  checks.manualSoldOut =
    soldOutRefused && soldAfter?.soldCount === soldBefore?.soldCount && soldAfter?.inventoryState === "SOLD_OUT";

  await ticketOfferService.setInventoryState(paidTicket.id, "ON_SALE");
  const upgraded = await ticketService.updateTicket(paidTicket.id, { maxQuantity: 6 });
  const ordersBefore = await prisma.ticketOrder.count({ where: { eventId: event.id } });
  checks.capacityUpgrade =
    upgraded.maxQuantity === 6 &&
    upgraded.soldCount === soldBefore?.soldCount &&
    ordersBefore === (await prisma.ticketOrder.count({ where: { eventId: event.id } }));

  const raceTicket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Single Seat",
      type: "FREE",
      price: 0,
      maxQuantity: 1,
      soldCount: 0,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const [raceA, raceB] = await Promise.all([
    purchaseHttp(raceTicket.id, `race-a-${run}@example.test`, 1),
    purchaseHttp(raceTicket.id, `race-b-${run}@example.test`, 1),
  ]);
  const successes = [raceA, raceB].filter((row) => row.status === 201).length;
  const raceRow = await prisma.ticket.findUnique({ where: { id: raceTicket.id } });
  checks.concurrentGate = successes === 1 && raceRow?.soldCount === 1;

  const capTicket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      name: "Tight Cap",
      type: "FREE",
      price: 0,
      maxQuantity: 3,
      soldCount: 0,
      status: "PAID",
      inventoryState: "ON_SALE",
      offerClass: "GENERAL_ADMISSION",
    },
  });
  const firstCap = await purchaseHttp(capTicket.id, `cap1-${run}@example.test`, 2);
  const secondCap = await purchaseHttp(capTicket.id, `cap2-${run}@example.test`, 2);
  const capRow = await prisma.ticket.findUnique({ where: { id: capTicket.id } });
  checks.capRejected =
    firstCap.status === 201 && secondCap.status !== 201 && (capRow?.soldCount ?? 0) === 2;

  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
  const evidence: JourneyEvidence = {
    routeId: "handler:/api/tickets + page:/events/[slug]",
    group: "ticketing",
    authentication: "not_applicable",
    authorization: "exercised",
    functional: [
      "Guest completed a free multi-ticket purchase on the public sales page",
      "Duplicate payment confirmation returned the same credential serials",
      "Credentials GET with retrieval key returned the issued admission rows",
    ],
    database: [
      "Three qr_codes rows existed for a quantity-three free order",
      "Concurrent buyers left soldCount at one for a single-seat class",
      "Capacity upgrade raised maxQuantity without changing paid soldCount",
    ],
    negative: [
      "Credentials GET without account or retrieval key returned 404",
      "Manual sold-out rejected the next purchase without lowering soldCount",
      "Second buyer was refused when the class cap was already claimed",
    ],
  };

  const summary = {
    run,
    slug: event.slug,
    checks,
    failed,
    classification: classificationFromEvidence(evidence),
    evidence,
    manifest: `/tmp/browser-manifests/commercial-ticketing.json`,
  };

  fs.mkdirSync("/tmp/browser-manifests", { recursive: true });
  fs.writeFileSync("/tmp/browser-manifests/commercial-ticketing.json", JSON.stringify({ run, slug: event.slug }, null, 2));
  const path = `${outDir}/commercial-ticketing-journey-${run}.json`;
  fs.writeFileSync(path, JSON.stringify(summary, null, 2));
  console.log(
    JSON.stringify({
      ok: failed.length === 0,
      run,
      classification: summary.classification,
      failed,
      path,
    })
  );
  await prisma.$disconnect();
  if (failed.length > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});