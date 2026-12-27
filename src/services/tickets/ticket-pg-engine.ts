/**
 * Isolated PostgreSQL ticket inventory engine.
 *
 * The product TicketService remains on SQLite Prisma. This engine applies the
 * same inventory, hold, settlement, and issuance invariants on a disposable
 * PostgreSQL 16 schema so concurrency can be proven with real row locks.
 */

import { randomUUID } from "node:crypto";
import { hasInventory, isClosedTicketOrder, isSettledTicketOrder } from "@/lib/tickets/inventory";
import { isPendingReservationExpired, ticketReservationTtlMs } from "@/lib/tickets/lifecycle";
import { getTicketPgClient, withTicketPgTx, type TicketPgTx } from "@/lib/tickets/pg-pool";

const HOLD_TTL_MS = 10 * 60 * 1000;

export type TicketPgPurchaseInput = {
  ticketId: string;
  buyerName: string;
  buyerEmail?: string | null;
  quantity: number;
  idempotencyKey?: string | null;
};

async function lockOffer(tx: TicketPgTx, ticketId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM ticket_pg_offers WHERE id = ${ticketId} FOR UPDATE
  `;
  if (!rows[0]) throw new Error("Ticket not found");
  return tx.ticketPgOffer.findUniqueOrThrow({ where: { id: ticketId } });
}

async function expireStaleHoldsForTicket(tx: TicketPgTx, ticketId: string, now = new Date()) {
  const cutoff = new Date(now.getTime() - ticketReservationTtlMs());
  await tx.ticketPgOrder.updateMany({
    where: { ticketId, status: "PENDING", createdAt: { lt: cutoff } },
    data: { status: "EXPIRED" },
  });
}

async function pendingQuantity(tx: TicketPgTx, ticketId: string) {
  const pending = await tx.ticketPgOrder.aggregate({
    where: { ticketId, status: "PENDING" },
    _sum: { quantity: true },
  });
  return Number(pending._sum.quantity ?? 0);
}

async function issueCredentials(tx: TicketPgTx, orderId: string, quantity: number) {
  const existing = await tx.ticketPgCredential.findMany({ where: { orderId } });
  if (existing.length === quantity) return existing;
  if (existing.length > 0) {
    throw new Error("Ticket credentials are inconsistent with the paid order");
  }
  const created = [];
  for (let index = 0; index < quantity; index += 1) {
    created.push(
      await tx.ticketPgCredential.create({
        data: {
          id: randomUUID(),
          orderId,
          serial: `tpg_${orderId}_${index + 1}_${randomUUID()}`,
        },
      })
    );
  }
  return created;
}

export async function purchaseTicketPg(input: TicketPgPurchaseInput) {
  if (!Number.isFinite(input.quantity) || input.quantity < 1) {
    throw new Error("Quantity must be at least 1");
  }
  return withTicketPgTx(async (tx) => {
    if (input.idempotencyKey) {
      const replay = await tx.ticketPgOrder.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (replay) return { order: replay, replayed: true as const };
    }

    const ticket = await lockOffer(tx, input.ticketId);
    if (ticket.status === "CANCELLED") throw new Error("This ticket type is no longer available");
    if (ticket.status !== "PAID") throw new Error("This ticket is not yet available for purchase");
    if (ticket.inventoryState === "PAUSED") throw new Error("This ticket offer is paused");
    if (ticket.inventoryState === "SOLD_OUT") throw new Error("Sold out");
    if (ticket.inventoryState === "CLOSED") throw new Error("Sales closed");

    await expireStaleHoldsForTicket(tx, ticket.id);

    if (input.buyerEmail) {
      const duplicate = await tx.ticketPgOrder.findFirst({
        where: { ticketId: ticket.id, buyerEmail: input.buyerEmail, status: "PENDING" },
      });
      if (duplicate) throw new Error("A pending order already exists for this buyer");
    }

    const held = ticket.soldCount + (await pendingQuantity(tx, ticket.id));
    if (!hasInventory(held, ticket.maxQuantity, input.quantity)) {
      throw new Error("Not enough tickets available");
    }

    const totalMinor = ticket.priceMinor * input.quantity;
    const isFree = totalMinor === 0;
    const order = await tx.ticketPgOrder.create({
      data: {
        id: randomUUID(),
        eventId: ticket.eventId,
        ticketId: ticket.id,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail ?? null,
        quantity: input.quantity,
        totalMinor,
        currency: ticket.currency,
        status: isFree ? "PAID" : "PENDING",
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });

    if (isFree) {
      if (ticket.maxQuantity != null) {
        const claimed = await tx.ticketPgOffer.updateMany({
          where: { id: ticket.id, soldCount: { lte: ticket.maxQuantity - input.quantity } },
          data: { soldCount: { increment: input.quantity } },
        });
        if (claimed.count === 0) throw new Error("Not enough tickets available");
      } else {
        await tx.ticketPgOffer.update({
          where: { id: ticket.id },
          data: { soldCount: { increment: input.quantity } },
        });
      }
      await issueCredentials(tx, order.id, order.quantity);
    }

    return { order, replayed: false as const, requiresPayment: !isFree };
  });
}

export async function confirmTicketPurchasePg(input: {
  orderId: string;
  paymentReference: string;
  paymentIdempotencyKey: string;
  amountMinor: number;
  currency: string;
}) {
  const cutoff = new Date(Date.now() - ticketReservationTtlMs());
  const client = getTicketPgClient();
  const expired = await client.ticketPgOrder.updateMany({
    where: { id: input.orderId, status: "PENDING", createdAt: { lte: cutoff } },
    data: { status: "EXPIRED" },
  });
  if (expired.count > 0) throw new Error("This reservation has expired");

  return withTicketPgTx(async (tx) => {
    const order = await tx.ticketPgOrder.findUnique({ where: { id: input.orderId } });
    if (!order) throw new Error("Order not found");
    if (isClosedTicketOrder(order.status)) throw new Error("This order can no longer be confirmed");
    if (order.status === "PENDING" && isPendingReservationExpired(order.createdAt)) {
      throw new Error("This reservation has expired");
    }

    const existingPayment = await tx.ticketPgPayment.findUnique({
      where: { idempotencyKey: input.paymentIdempotencyKey },
    });
    if (existingPayment) {
      if (existingPayment.orderId !== order.id || existingPayment.reference !== input.paymentReference) {
        throw new Error("Payment idempotency key does not match this order");
      }
      const credentials = await tx.ticketPgCredential.findMany({ where: { orderId: order.id } });
      return { order, alreadyPaid: true as const, credentials, payment: existingPayment };
    }

    if (isSettledTicketOrder(order.status)) {
      const credentials = await tx.ticketPgCredential.findMany({ where: { orderId: order.id } });
      const payment = await tx.ticketPgPayment.findFirst({
        where: { orderId: order.id, status: "SUCCESSFUL" },
      });
      return { order, alreadyPaid: true as const, credentials, payment };
    }

    if (order.currency !== input.currency.toUpperCase() && order.currency !== input.currency) {
      throw new Error("Payment currency does not match the ticket order");
    }
    if (order.totalMinor !== input.amountMinor) {
      throw new Error("Payment amount does not match the ticket order");
    }

    const ticket = await lockOffer(tx, order.ticketId);
    const claimedOrder = await tx.ticketPgOrder.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "PAID" },
    });
    if (claimedOrder.count === 0) {
      const latest = await tx.ticketPgOrder.findUniqueOrThrow({ where: { id: order.id } });
      const credentials = await tx.ticketPgCredential.findMany({ where: { orderId: order.id } });
      return { order: latest, alreadyPaid: true as const, credentials, payment: null };
    }

    if (ticket.maxQuantity != null) {
      const stock = await tx.ticketPgOffer.updateMany({
        where: { id: ticket.id, soldCount: { lte: ticket.maxQuantity - order.quantity } },
        data: { soldCount: { increment: order.quantity } },
      });
      if (stock.count === 0) {
        await tx.ticketPgOrder.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
        throw new Error("Not enough tickets available");
      }
    } else {
      await tx.ticketPgOffer.update({
        where: { id: ticket.id },
        data: { soldCount: { increment: order.quantity } },
      });
    }

    const payment = await tx.ticketPgPayment.create({
      data: {
        id: randomUUID(),
        orderId: order.id,
        reference: input.paymentReference,
        idempotencyKey: input.paymentIdempotencyKey,
        amountMinor: input.amountMinor,
        currency: order.currency,
        status: "SUCCESSFUL",
      },
    });

    await tx.ticketPgLedgerSale.create({
      data: {
        id: randomUUID(),
        paymentId: payment.id,
        orderId: order.id,
        grossMinor: payment.amountMinor,
      },
    });

    const credentials = await issueCredentials(tx, order.id, order.quantity);
    const paid = await tx.ticketPgOrder.findUniqueOrThrow({ where: { id: order.id } });
    return { order: paid, alreadyPaid: false as const, credentials, payment };
  });
}

export async function expirePendingTicketOrdersPg(now = new Date()) {
  const cutoff = new Date(now.getTime() - ticketReservationTtlMs());
  const result = await getTicketPgClient().ticketPgOrder.updateMany({
    where: { status: "PENDING", createdAt: { lt: cutoff } },
    data: { status: "EXPIRED" },
  });
  return result.count;
}

export async function holdSeatsPg(input: { layoutId: string; userId: string; seatIds: string[] }) {
  const unique = Array.from(new Set(input.seatIds)).slice(0, 12);
  if (!unique.length) throw new Error("Select at least one seat");

  return withTicketPgTx(async (tx) => {
    const now = new Date();
    await tx.ticketPgSeatHold.updateMany({
      where: { status: "HELD", expiresAt: { lte: now } },
      data: { status: "EXPIRED" },
    });
    for (const seatId of unique) {
      await tx.$executeRaw`
        UPDATE ticket_pg_seats AS seat
        SET status = 'AVAILABLE'
        WHERE seat.id = ${seatId}
          AND seat.status = 'HELD'
          AND NOT EXISTS (
            SELECT 1 FROM ticket_pg_seat_holds AS hold
            WHERE hold.seat_id = seat.id AND hold.status = 'HELD'
          )
      `;
    }

    const seats: Array<{ id: string; label: string; status: string; layout_id: string }> = [];
    for (const seatId of unique) {
      const locked = await tx.$queryRaw<Array<{ id: string; label: string; status: string; layout_id: string }>>`
        SELECT id, label, status, layout_id
        FROM ticket_pg_seats
        WHERE id = ${seatId}
        FOR UPDATE
      `;
      if (locked[0]) seats.push(locked[0]);
    }
    if (seats.length !== unique.length) throw new Error("Invalid seats for layout");

    const expiresAt = new Date(Date.now() + HOLD_TTL_MS);
    const holds = [];
    for (const seat of seats) {
      if (seat.layout_id !== input.layoutId) throw new Error("Invalid seats for layout");
      if (seat.status === "SOLD" || seat.status === "BLOCKED") {
        throw new Error(`Seat ${seat.label} unavailable`);
      }
      const active = await tx.ticketPgSeatHold.findFirst({
        where: { seatId: seat.id, status: "HELD", expiresAt: { gt: now } },
      });
      if (active && active.userId !== input.userId) {
        throw new Error(`Seat ${seat.label} already held`);
      }
      await tx.ticketPgSeat.update({ where: { id: seat.id }, data: { status: "HELD" } });
      holds.push(
        await tx.ticketPgSeatHold.create({
          data: {
            id: randomUUID(),
            layoutId: input.layoutId,
            seatId: seat.id,
            userId: input.userId,
            status: "HELD",
            expiresAt,
          },
        })
      );
    }
    return { holds, expiresAt };
  });
}

export async function expireSeatHoldsPg(now = new Date()) {
  return withTicketPgTx(async (tx) => {
    const expired = await tx.ticketPgSeatHold.updateMany({
      where: { status: "HELD", expiresAt: { lte: now } },
      data: { status: "EXPIRED" },
    });
    await tx.$executeRaw`
      UPDATE ticket_pg_seats AS seat
      SET status = 'AVAILABLE'
      WHERE seat.status = 'HELD'
        AND NOT EXISTS (
          SELECT 1 FROM ticket_pg_seat_holds AS hold
          WHERE hold.seat_id = seat.id AND hold.status = 'HELD' AND hold.expires_at > ${now}
        )
    `;
    return expired.count;
  });
}

export async function purchaseTicketPgThenFail(input: TicketPgPurchaseInput) {
  return withTicketPgTx(async (tx) => {
    const ticket = await lockOffer(tx, input.ticketId);
    await tx.ticketPgOrder.create({
      data: {
        id: randomUUID(),
        eventId: ticket.eventId,
        ticketId: ticket.id,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail ?? null,
        quantity: input.quantity,
        totalMinor: ticket.priceMinor * input.quantity,
        currency: ticket.currency,
        status: "PENDING",
      },
    });
    throw new Error("forced rollback");
  });
}
