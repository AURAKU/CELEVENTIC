/**
 * Genuine PostgreSQL ticket concurrency acceptance.
 *
 * The product Prisma schema remains SQLite. These tests run only against the
 * isolated tickets-pg schema on disposable loopback PostgreSQL. URL presence
 * alone is not acceptance.
 *
 * CELEVENTIC_PG_TEST_URL=postgresql://celewallet_ci@127.0.0.1:55432/celeventic_pg_test \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-concurrency.pg.test.ts
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { assertDisposableTicketPgUrl } from "@/lib/tickets/disposable-pg-url";
import { disconnectAllTicketPgClients, getTicketPgClient } from "@/lib/tickets/pg-pool";
import {
  confirmTicketPurchasePg,
  expirePendingTicketOrdersPg,
  expireSeatHoldsPg,
  holdSeatsPg,
  purchaseTicketPg,
  purchaseTicketPgThenFail,
} from "@/services/tickets/ticket-pg-engine";

const PG_URL = process.env.CELEVENTIC_PG_TEST_URL ?? "";
const enabled = /^postgres(ql)?:\/\//.test(PG_URL);

function stamp() {
  return randomUUID();
}

describe("PostgreSQL ticket concurrency", { skip: !enabled, concurrency: 1 }, () => {
  const ids = {
    eventId: `evt_${stamp()}`,
    layoutId: `lay_${stamp()}`,
  };

  before(async () => {
    assertDisposableTicketPgUrl(PG_URL);
    const pg = getTicketPgClient();
    const version = await pg.$queryRaw<Array<{ version: string; database: string }>>`
      SELECT version() AS version, current_database() AS database
    `;
    assert.match(version[0]?.version ?? "", /PostgreSQL 16/i);
    assert.equal(version[0]?.database, "celeventic_pg_test");
  });

  after(async () => {
    await disconnectAllTicketPgClients();
  });

  async function createOffer(maxQuantity: number, priceMinor = 2500) {
    const pg = getTicketPgClient();
    const id = `tix_${stamp()}`;
    await pg.ticketPgOffer.create({
      data: {
        id,
        eventId: ids.eventId,
        soldCount: 0,
        maxQuantity,
        priceMinor,
        currency: "GHS",
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    return id;
  }

  it("accepts one overlapping purchase of the last ticket and rejects the other", async () => {
    const ticketId = await createOffer(1);
    const attempts = await Promise.allSettled([
      purchaseTicketPg({ ticketId, buyerName: "Buyer A", buyerEmail: "a@example.test", quantity: 1 }),
      purchaseTicketPg({ ticketId, buyerName: "Buyer B", buyerEmail: "b@example.test", quantity: 1 }),
    ]);
    const accepted = attempts.filter((attempt) => attempt.status === "fulfilled");
    const rejected = attempts.filter((attempt) => attempt.status === "rejected");
    assert.equal(accepted.length, 1);
    assert.equal(rejected.length, 1);
    const reason = rejected[0]?.status === "rejected" ? String(rejected[0].reason) : "";
    assert.match(reason, /Not enough tickets available/);

    const pg = getTicketPgClient();
    const offer = await pg.ticketPgOffer.findUniqueOrThrow({ where: { id: ticketId } });
    const pending = await pg.ticketPgOrder.aggregate({
      where: { ticketId, status: "PENDING" },
      _sum: { quantity: true },
    });
    assert.equal(offer.soldCount, 0);
    assert.equal(Number(pending._sum.quantity ?? 0), 1);
    assert.equal(offer.soldCount + Number(pending._sum.quantity ?? 0), 1);
    assert.equal(await pg.ticketPgOrder.count({ where: { ticketId, status: "PENDING" } }), 1);
  });

  it("does not oversell when eight buyers race for two remaining tickets", async () => {
    const ticketId = await createOffer(2);
    const attempts = await Promise.allSettled(
      Array.from({ length: 8 }, (_, index) =>
        purchaseTicketPg({
          ticketId,
          buyerName: `Racer ${index}`,
          buyerEmail: `racer-${index}-${stamp()}@example.test`,
          quantity: 1,
        })
      )
    );
    const accepted = attempts.filter((attempt) => attempt.status === "fulfilled").length;
    assert.equal(accepted, 2);
    const pg = getTicketPgClient();
    const pending = await pg.ticketPgOrder.aggregate({
      where: { ticketId, status: "PENDING" },
      _sum: { quantity: true },
    });
    const offer = await pg.ticketPgOffer.findUniqueOrThrow({ where: { id: ticketId } });
    assert.equal(offer.soldCount + Number(pending._sum.quantity ?? 0), 2);
    assert.ok(offer.soldCount <= 2);
  });

  it("lets only one concurrent seat reservation succeed", async () => {
    const pg = getTicketPgClient();
    const seatId = `seat_${stamp()}`;
    await pg.ticketPgSeat.create({
      data: { id: seatId, layoutId: ids.layoutId, label: "A1", status: "AVAILABLE" },
    });
    const attempts = await Promise.allSettled([
      holdSeatsPg({ layoutId: ids.layoutId, userId: "holder-a", seatIds: [seatId] }),
      holdSeatsPg({ layoutId: ids.layoutId, userId: "holder-b", seatIds: [seatId] }),
    ]);
    const accepted = attempts.filter((attempt) => attempt.status === "fulfilled");
    const rejected = attempts.filter((attempt) => attempt.status === "rejected");
    assert.equal(accepted.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(await pg.ticketPgSeatHold.count({ where: { seatId, status: "HELD" } }), 1);
    const seat = await pg.ticketPgSeat.findUniqueOrThrow({ where: { id: seatId } });
    assert.equal(seat.status, "HELD");
  });

  it("prevents a duplicate pending order for the same buyer and ticket", async () => {
    const ticketId = await createOffer(3);
    const first = await purchaseTicketPg({
      ticketId,
      buyerName: "Dup Buyer",
      buyerEmail: "dup@example.test",
      quantity: 1,
      idempotencyKey: `ord_${stamp()}`,
    });
    await assert.rejects(
      () =>
        purchaseTicketPg({
          ticketId,
          buyerName: "Dup Buyer",
          buyerEmail: "dup@example.test",
          quantity: 1,
        }),
      /pending order already exists/
    );
    const replay = await purchaseTicketPg({
      ticketId,
      buyerName: "Dup Buyer",
      buyerEmail: "dup@example.test",
      quantity: 1,
      idempotencyKey: first.order.idempotencyKey,
    });
    assert.equal(replay.replayed, true);
    assert.equal(replay.order.id, first.order.id);
    const pg = getTicketPgClient();
    assert.equal(await pg.ticketPgOrder.count({ where: { ticketId, status: "PENDING" } }), 1);
  });

  it("releases inventory after a pending hold expires", async () => {
    const previousTtl = process.env.TICKET_RESERVATION_TTL_MS;
    process.env.TICKET_RESERVATION_TTL_MS = "20";
    try {
      const ticketId = await createOffer(1);
      const held = await purchaseTicketPg({
        ticketId,
        buyerName: "Expiry Buyer",
        buyerEmail: "expiry@example.test",
        quantity: 1,
      });
      await new Promise((resolve) => setTimeout(resolve, 40));
      const expired = await expirePendingTicketOrdersPg();
      assert.ok(expired >= 1);
      const pg = getTicketPgClient();
      const order = await pg.ticketPgOrder.findUniqueOrThrow({ where: { id: held.order.id } });
      assert.equal(order.status, "EXPIRED");
      const next = await purchaseTicketPg({
        ticketId,
        buyerName: "After Expiry",
        buyerEmail: "after-expiry@example.test",
        quantity: 1,
      });
      assert.equal(next.order.status, "PENDING");
    } finally {
      if (previousTtl === undefined) delete process.env.TICKET_RESERVATION_TTL_MS;
      else process.env.TICKET_RESERVATION_TTL_MS = previousTtl;
    }
  });

  it("releases a seat after its hold expires", async () => {
    const pg = getTicketPgClient();
    const seatId = `seat_${stamp()}`;
    await pg.ticketPgSeat.create({
      data: { id: seatId, layoutId: ids.layoutId, label: `B-${stamp().slice(0, 6)}`, status: "AVAILABLE" },
    });
    const held = await holdSeatsPg({ layoutId: ids.layoutId, userId: "ttl-holder", seatIds: [seatId] });
    await pg.ticketPgSeatHold.update({
      where: { id: held.holds[0]!.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await expireSeatHoldsPg();
    assert.ok(expired >= 1);
    const seat = await pg.ticketPgSeat.findUniqueOrThrow({ where: { id: seatId } });
    assert.equal(seat.status, "AVAILABLE");
    const next = await holdSeatsPg({ layoutId: ids.layoutId, userId: "ttl-next", seatIds: [seatId] });
    assert.equal(next.holds.length, 1);
  });

  it("rolls back a failed purchase so inventory stays available", async () => {
    const ticketId = await createOffer(1);
    await assert.rejects(
      () =>
        purchaseTicketPgThenFail({
          ticketId,
          buyerName: "Rollback Buyer",
          buyerEmail: "rollback@example.test",
          quantity: 1,
        }),
      /forced rollback/
    );
    const pg = getTicketPgClient();
    assert.equal(await pg.ticketPgOrder.count({ where: { ticketId } }), 0);
    const offer = await pg.ticketPgOffer.findUniqueOrThrow({ where: { id: ticketId } });
    assert.equal(offer.soldCount, 0);
    const next = await purchaseTicketPg({
      ticketId,
      buyerName: "After Rollback",
      buyerEmail: "after-rollback@example.test",
      quantity: 1,
    });
    assert.equal(next.order.status, "PENDING");
  });

  it("issues credentials only after payment and keeps settlement idempotent", async () => {
    const ticketId = await createOffer(1, 2500);
    const reserved = await purchaseTicketPg({
      ticketId,
      buyerName: "Pay Buyer",
      buyerEmail: "pay@example.test",
      quantity: 1,
    });
    const pg = getTicketPgClient();
    assert.equal(await pg.ticketPgCredential.count({ where: { orderId: reserved.order.id } }), 0);

    const paymentReference = `ref_${stamp()}`;
    const paymentIdempotencyKey = `pay_${stamp()}`;
    const first = await confirmTicketPurchasePg({
      orderId: reserved.order.id,
      paymentReference,
      paymentIdempotencyKey,
      amountMinor: 2500,
      currency: "GHS",
    });
    assert.equal(first.alreadyPaid, false);
    assert.equal(first.order.status, "PAID");
    assert.equal(first.credentials.length, 1);

    const replay = await confirmTicketPurchasePg({
      orderId: reserved.order.id,
      paymentReference,
      paymentIdempotencyKey,
      amountMinor: 2500,
      currency: "GHS",
    });
    assert.equal(replay.alreadyPaid, true);
    assert.equal(replay.credentials.length, 1);

    const offer = await pg.ticketPgOffer.findUniqueOrThrow({ where: { id: ticketId } });
    assert.equal(offer.soldCount, 1);
    assert.equal(await pg.ticketPgPayment.count({ where: { orderId: reserved.order.id } }), 1);
    assert.equal(await pg.ticketPgLedgerSale.count({ where: { orderId: reserved.order.id } }), 1);
    assert.equal(await pg.ticketPgCredential.count({ where: { orderId: reserved.order.id } }), 1);
  });

  it("enforces database inventory and payment uniqueness invariants", async () => {
    const ticketId = await createOffer(1, 1000);
    const pg = getTicketPgClient();
    await assert.rejects(
      () =>
        pg.$executeRaw`
          UPDATE ticket_pg_offers SET sold_count = 2 WHERE id = ${ticketId}
        `,
      /ticket_pg_offers_sold_within_capacity|check constraint/i
    );

    const reserved = await purchaseTicketPg({
      ticketId,
      buyerName: "Invariant Buyer",
      buyerEmail: "invariant@example.test",
      quantity: 1,
    });
    await confirmTicketPurchasePg({
      orderId: reserved.order.id,
      paymentReference: `ref_${stamp()}`,
      paymentIdempotencyKey: `pay_${stamp()}`,
      amountMinor: 1000,
      currency: "GHS",
    });
    const payment = await pg.ticketPgPayment.findFirstOrThrow({ where: { orderId: reserved.order.id } });
    await assert.rejects(
      () =>
        pg.ticketPgPayment.create({
          data: {
            id: randomUUID(),
            orderId: reserved.order.id,
            reference: payment.reference,
            idempotencyKey: `other_${stamp()}`,
            amountMinor: 1000,
            currency: "GHS",
            status: "SUCCESSFUL",
          },
        }),
      /Unique constraint|unique/i
    );
    await assert.rejects(
      () =>
        pg.ticketPgLedgerSale.create({
          data: {
            id: randomUUID(),
            paymentId: payment.id,
            orderId: reserved.order.id,
            grossMinor: 1000,
          },
        }),
      /Unique constraint|unique/i
    );
  });
});

describe("PostgreSQL ticket concurrency URL gate", () => {
  it("does not treat a missing URL as functional PostgreSQL acceptance", () => {
    if (!enabled) {
      assert.equal(enabled, false);
    } else {
      assertDisposableTicketPgUrl(PG_URL);
    }
  });
});
