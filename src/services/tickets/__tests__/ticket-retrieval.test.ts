/**
 * Issued credentials for one paid order are retrievable by the existing key
 * check and credential load. Quantity 2 returns two credential ids and serials.
 * A wrong retrieval key returns nothing. Tokens are not printed.
 *
 * DATABASE_URL=file:/tmp/ticket-retrieval.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/tickets/__tests__/ticket-retrieval.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";

const DB_MARK = "/tmp/ticket-retrieval.db";
const SOURCE_DB = "/tmp/ticket-settlement-reconcile.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes(DB_MARK) ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-retrieval.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
process.env.REDIS_URL = "";

const require = createRequire(import.meta.url);
const nextAuthNext = require("next-auth/next") as {
  getServerSession: () => Promise<null>;
};
nextAuthNext.getServerSession = async () => null;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [SOURCE_DB, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `ticket-retrieval-org-${stamp}`;
const quantity = 2;
const wrongKey = "wrong-retrieval-key";

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;

function publicText(value: unknown): string {
  return JSON.stringify(value, (key, nested) => (key === "dataUrl" ? undefined : nested));
}

describe("customer ticket retrieval", { concurrency: 1 }, () => {
  const eventIds: string[] = [];

  after(async () => {
    if (!prisma) return;
    for (const eventId of eventIds) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.eventWalletAccount.deleteMany({ where: { eventId } });
      await prisma.walletTransaction.deleteMany({ where: { eventId } });
      await prisma.wallet.deleteMany({ where: { eventId } });
      await prisma.paymentLog.deleteMany({ where: { payment: { ticketOrder: { eventId } } } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("returns two credential ids and serials for the right key and nothing for the wrong key", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { loadOrderCredentials, listIssuedSerials, retrievalKeyMatches } = await import(
      "@/services/tickets/ticket-issuance"
    );
    const { GET } = await import("@/app/api/tickets/orders/[orderId]/credentials/route");

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes(DB_MARK), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Retrieval Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `ticket-retrieval-${stamp}`,
        title: "Ticket Retrieval",
        eventType: "CONCERT",
        hostName: "Retrieval Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventIds.push(event.id);
    const created = await db.ticket.create({
      data: {
        eventId: event.id,
        name: "Retrieval Admission",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity,
        maxQuantity: quantity,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });

    const purchased = await ticketService.purchaseTicket({
      ticketId: created.id,
      buyerName: "Sandbox Buyer",
      quantity,
    });
    const orderId = purchased.order.id;
    const retrievalKey = purchased.retrievalKey;
    assert.equal(purchased.requiresPayment, true);
    assert.equal(purchased.credentials.length, 0);
    if (!retrievalKey) throw new Error("Sandbox settlement session was not issued");

    const started = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!started.settlementToken) throw new Error("Sandbox settlement session was not issued");
    const receipt = await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });
    assert.equal(receipt.orderStatus, "PAID");
    assert.equal(receipt.issuedCount, quantity);

    const allowed = await retrievalKeyMatches(event.id, orderId, retrievalKey);
    assert.equal(allowed, true);
    const loaded = allowed ? await loadOrderCredentials(event.id, orderId) : [];
    const rows = loaded.map((credential) => ({
      qrCodeId: credential.qrCodeId,
      serial: credential.serial,
    }));
    assert.equal(rows.length, quantity);
    assert.equal(new Set(rows.map((row) => row.qrCodeId)).size, quantity);
    assert.equal(new Set(rows.map((row) => row.serial)).size, quantity);
    assert.equal(rows.every((row) => row.qrCodeId.length > 0 && row.serial.length > 0), true);
    assert.equal(loaded.some((credential) => "token" in credential), false);

    const serials = await listIssuedSerials(event.id, orderId);
    assert.equal(serials.length, quantity);
    assert.equal(
      serials.every((serial) => rows.some((row) => row.serial === serial)),
      true
    );

    const denied = await retrievalKeyMatches(event.id, orderId, wrongKey);
    assert.equal(denied, false);
    const hidden = denied ? await loadOrderCredentials(event.id, orderId) : [];
    assert.equal(hidden.length, 0);

    const found = await GET(
      new Request(`http://127.0.0.1/api/tickets/orders/${encodeURIComponent(orderId)}/credentials?key=${encodeURIComponent(retrievalKey)}`),
      { params: Promise.resolve({ orderId }) }
    );
    assert.equal(found.status, 200);
    const foundBody = (await found.json()) as {
      data?: { items?: Array<{ serial?: string; token?: string }> };
    };
    const foundItems = foundBody.data?.items ?? [];
    assert.equal(foundItems.length, quantity);
    assert.equal(
      foundItems.every((item) => rows.some((row) => row.serial === item.serial)),
      true
    );
    assert.equal(foundItems.some((item) => "token" in item || "qrCodeId" in item), false);

    const missing = await GET(
      new Request(`http://127.0.0.1/api/tickets/orders/${encodeURIComponent(orderId)}/credentials?key=${encodeURIComponent(wrongKey)}`),
      { params: Promise.resolve({ orderId }) }
    );
    assert.equal(missing.status, 404);
    const missingBody = (await missing.json()) as { data?: { items?: unknown[] } };
    assert.equal(missingBody.data, undefined);
    assert.equal(Array.isArray(missingBody.data?.items) ? missingBody.data.items.length : 0, 0);

    const stored = await db.qrCode.findMany({
      where: { id: { in: rows.map((row) => row.qrCodeId) } },
      select: { token: true },
    });
    const surface = publicText({
      rows,
      serials,
      foundSerials: foundItems.map((item) => item.serial ?? ""),
      missing: missing.status,
    });
    let secretLeaked = false;
    for (const row of stored) {
      if (!row.token || surface.includes(row.token)) secretLeaked = true;
    }
    if (surface.includes(retrievalKey) || surface.includes(started.settlementToken)) secretLeaked = true;
    assert.equal(secretLeaked, false);
  });
});
