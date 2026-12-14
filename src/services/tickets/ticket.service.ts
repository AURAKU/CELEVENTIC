import { Prisma, type TicketStatus, type TicketType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, MAX_LIMIT, SALES_CHANNEL_LIMIT, SALES_DATE_LIMIT, TICKET_TYPE_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";
import { decimalToMinorUnits, minorToDecimalString } from "@/lib/gifts/money";
import {
  applyPromoDiscountMinor,
  incrementPromoUse,
  ensureTicketPromosImported,
  validateTicketPromo,
} from "@/lib/tickets/promo-storage";
import {
  hasInventory,
  isClosedTicketOrder,
  isSettledTicketOrder,
} from "@/lib/tickets/inventory";
import {
  canCancelTicketOrder,
  canRefundTicketOrder,
  canTransferTicketOrder,
  isPendingReservationExpired,
  refundReleasesInventory,
  ticketReservationTtlMs,
} from "@/lib/tickets/lifecycle";
import { postTicketRefund } from "@/services/tickets/ticket-ledger.service";
import { loadOwnedCelePassAdmission } from "@/services/tickets/celepass-admission";
import { assertCommercialCapacity, capacityUpgrade, readCommercialPolicy, transfersAllowed } from "@/lib/tickets/commercial-campaign";
import { buildTicketCommandCenter, discountFromChargedPrice, gateCounts, remainingTicketInventory } from "@/lib/tickets/command-center";
import {
  admissionProgressForOrders,
  assertUnusedIssuedCredentials,
  issueOrderCredentials,
  loadOrderCredentials,
  newRetrievalKey,
  orderCredentialsWereReplaced,
  recordReservationKey,
  replaceOrderCredentials,
  revokeCredentialIds,
} from "@/services/tickets/ticket-issuance";

const TICKET_TX = { maxWait: 10_000, timeout: 10_000 } as const;
const purchaseGates = new Map<string, Promise<unknown>>();

/**
 * Process-local purchase serialization. This prevents a 40-buyer stampede from
 * exhausting SQLite's single writer inside one Node process. It does not
 * coordinate across PM2 cluster workers or multiple app instances. Production
 * SQLite must keep `celeventic` at `instances: 1` / `exec_mode: "fork"`.
 */

async function assertEventCapacity(
  tx: Prisma.TransactionClient,
  ticket: {
    id: string;
    eventId: string;
    soldCount: number;
    maxQuantity: number | null;
    eligibilityJson: string;
    event: { package: { ticketLimit: number } | null };
  },
  quantity: number,
  buyerEmail?: string | null,
  excludeOrderId?: string
) {
  const policy = readCommercialPolicy(ticket.eligibilityJson);
  const pendingWhere = {
    status: "PENDING" as const,
    ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
  };
  const [classPending, eventPending, issued, customer] = await Promise.all([
    tx.ticketOrder.aggregate({
      where: { ticketId: ticket.id, ...pendingWhere },
      _sum: { quantity: true },
    }),
    tx.ticketOrder.aggregate({
      where: { eventId: ticket.eventId, ...pendingWhere },
      _sum: { quantity: true },
    }),
    tx.ticket.aggregate({
      where: { eventId: ticket.eventId, status: { not: "CANCELLED" } },
      _sum: { soldCount: true },
    }),
    buyerEmail
      ? tx.ticketOrder.aggregate({
          where: {
            eventId: ticket.eventId,
            buyerEmail,
            status: { in: ["PENDING", "PAID"] },
            ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
          },
          _sum: { quantity: true },
        })
      : Promise.resolve({ _sum: { quantity: null } }),
  ]);
  const eventIssued = Number(issued._sum.soldCount ?? 0) + Number(eventPending._sum.quantity ?? 0);
  assertCommercialCapacity({
    quantity,
    classSold: ticket.soldCount,
    classPending: Number(classPending._sum.quantity ?? 0),
    classCapacity: ticket.maxQuantity,
    eventIssued,
    issuanceAllowance: ticket.event.package?.ticketLimit ?? null,
    venueCapacity: policy.venueCapacity,
    sessionIssued: eventIssued,
    sessionCapacity: policy.sessionCapacity,
    customerHeld: Number(customer._sum.quantity ?? 0),
    perCustomerLimit: policy.perCustomerLimit,
    manualSoldOut: policy.manualSoldOut,
    buyerIdentified: Boolean(buyerEmail?.trim()),
  });
}

async function withTicketGate<T>(ticketId: string, operation: () => Promise<T>): Promise<T> {
  const previous = purchaseGates.get(ticketId) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(operation);
  purchaseGates.set(ticketId, run);
  try {
    return await run;
  } finally {
    if (purchaseGates.get(ticketId) === run) purchaseGates.delete(ticketId);
  }
}

export interface CreateTicketInput {
  eventId: string;
  name: string;
  type: TicketType;
  description?: string;
  price: number;
  maxQuantity?: number;
}

export interface UpdateTicketInput {
  name?: string;
  type?: TicketType;
  description?: string;
  price?: number;
  maxQuantity?: number | null;
  status?: TicketStatus;
}

export interface PurchaseTicketInput {
  ticketId: string;
  buyerName: string;
  buyerEmail?: string;
  buyerPhone?: string;
  quantity: number;
  userId?: string;
  promoCode?: string;
}

export class TicketService {
  async createTicket(input: CreateTicketInput) {
    return prisma.ticket.create({
      data: {
        eventId: input.eventId,
        name: input.name,
        type: input.type,
        description: input.description,
        price: input.price,
        maxQuantity: input.maxQuantity,
        status: "PENDING",
      },
    });
  }

  async updateTicket(ticketId: string, input: UpdateTicketInput) {
    if (typeof input.maxQuantity === "number") {
      const current = await prisma.ticket.findUnique({ where: { id: ticketId } });
      if (!current) throw new Error("Ticket not found");
      const policy = readCommercialPolicy(current.eligibilityJson);
      const decision = capacityUpgrade({
        soldCount: current.soldCount,
        nextMax: input.maxQuantity,
        manualSoldOut: policy.manualSoldOut,
        inventoryState: current.inventoryState,
      });
      const { maxQuantity: _previousMax, ...rest } = input;
      return prisma.ticket.update({
        where: { id: ticketId },
        data: {
          ...rest,
          maxQuantity: decision.maxQuantity,
          inventoryState: decision.inventoryState,
          ...(decision.reopen ? { status: "PAID" as const } : {}),
        },
      });
    }
    return prisma.ticket.update({
      where: { id: ticketId },
      data: {
        ...input,
        maxQuantity: input.maxQuantity === null ? null : input.maxQuantity,
      },
    });
  }

  async deleteTicket(ticketId: string) {
    const orders = await prisma.ticketOrder.count({ where: { ticketId } });
    if (orders > 0) {
      return prisma.ticket.update({
        where: { id: ticketId },
        data: { status: "CANCELLED" },
      });
    }
    return prisma.ticket.delete({ where: { id: ticketId } });
  }

  async getEventTickets(eventId: string) {
    return prisma.ticket.findMany({
      where: { eventId, status: { not: "CANCELLED" } },
      orderBy: { price: "asc" },
    });
  }

  async getEventTicketPage(eventId: string, page = 1) {
    const where = { eventId, status: { not: "CANCELLED" as const } };
    const total = await prisma.ticket.count({ where });
    const window = listWindow(page, TICKET_TYPE_LIMIT, total);
    const rows = await prisma.ticket.findMany({
      where,
      orderBy: [{ price: "asc" }, { id: "asc" }],
      skip: window.skip,
      take: window.limit,
      select: {
        id: true,
        name: true,
        type: true,
        description: true,
        price: true,
        soldCount: true,
        maxQuantity: true,
        status: true,
      },
    });
    return paginatedResult(
      rows.map((ticket) => ({
        id: ticket.id,
        name: ticket.name,
        type: ticket.type,
        description: ticket.description,
        price: ticket.price.toString(),
        soldCount: ticket.soldCount,
        maxQuantity: ticket.maxQuantity,
        status: ticket.status,
      })),
      total,
      window.page,
      window.limit
    );
  }

  async publishTicket(ticketId: string) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { event: { include: { package: { select: { ticketLimit: true } } } } },
    });
    if (!ticket) throw new Error("Ticket not found");
    const { assertCampaignSalesEntitlement } = await import("@/lib/tickets/sales-activation");
    assertCampaignSalesEntitlement({
      packageTicketLimit: ticket.event.package?.ticketLimit,
      eligibilityJson: ticket.eligibilityJson,
      soldCount: ticket.soldCount,
    });
    return prisma.ticket.update({
      where: { id: ticketId },
      data: { status: "PAID", inventoryState: "ON_SALE" },
    });
  }

  async unpublishTicket(ticketId: string) {
    return prisma.ticket.update({ where: { id: ticketId }, data: { status: "PENDING" } });
  }

  async getPublicEventTickets(eventId: string) {
    return prisma.ticket.findMany({
      where: { eventId, status: "PAID" },
      orderBy: { price: "asc" },
    });
  }

  async getEventOrders(eventId: string, page = 1, limit = ADMIN_TABLE_LIMIT) {
    // Defense in depth: API already clamps via parsePaginationFromUrl, but
    // direct callers must not be able to request an unbounded Prisma take.
    const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit) || ADMIN_TABLE_LIMIT));
    const where = { eventId };
    const total = await prisma.ticketOrder.count({ where });
    const window = listWindow(page, safeLimit, total);
    const items = await prisma.ticketOrder.findMany({
      where,
      include: {
        ticket: { select: { id: true, name: true, type: true } },
        payments: { select: { id: true, status: true, amount: true, provider: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.limit,
    });
    const progress = await admissionProgressForOrders(
      eventId,
      items.map((order) => order.id)
    );
    return paginatedResult(
      items.map((order) => ({
        ...order,
        admission: progress.get(order.id) ?? null,
      })),
      total,
      window.page,
      window.limit
    );
  }

  async getEventStats(eventId: string, page = 1, limit = ADMIN_TABLE_LIMIT, datePage = 1, channelPage = 1) {
    const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit) || ADMIN_TABLE_LIMIT));
    const ticketWhere = { eventId, status: { not: "CANCELLED" as const } };
    const [ticketTotal, ticketSums, capacityGroups, orders, paidOrders, pendingOrders, cancelledOrders, expiredOrders, revenue, refunded, eventPackage] = await Promise.all([
      prisma.ticket.count({ where: ticketWhere }),
      prisma.ticket.aggregate({
        where: ticketWhere,
        _sum: { soldCount: true, maxQuantity: true },
      }),
      prisma.ticket.groupBy({
        by: ["maxQuantity", "soldCount"],
        where: ticketWhere,
        _count: { _all: true },
      }),
      prisma.ticketOrder.count({ where: { eventId } }),
      prisma.ticketOrder.count({ where: { eventId, status: "PAID" } }),
      prisma.ticketOrder.count({ where: { eventId, status: "PENDING" } }),
      prisma.ticketOrder.count({ where: { eventId, status: "CANCELLED" } }),
      prisma.ticketOrder.count({ where: { eventId, status: "EXPIRED" } }),
      prisma.ticketOrder.aggregate({
        where: { eventId, status: "PAID" },
        _sum: { totalAmount: true },
      }),
      prisma.ticketOrder.aggregate({
        where: { eventId, status: "REFUNDED" },
        _sum: { totalAmount: true },
      }),
      prisma.event.findUnique({
        where: { id: eventId },
        select: { package: { select: { ticketLimit: true } } },
      }),
    ]);

    const totalCapacity = Number(ticketSums._sum.maxQuantity ?? 0);
    const totalSold = Number(ticketSums._sum.soldCount ?? 0);
    const remainingInventory = remainingTicketInventory(
      capacityGroups.map((row) => ({
        maxQuantity: row.maxQuantity,
        soldCount: row.soldCount,
        count: row._count?._all ?? 0,
      }))
    );
    const window = listWindow(page, safeLimit, ticketTotal);
    const grossSales = Number(revenue._sum.totalAmount ?? 0);
    const refundedSales = Number(refunded._sum.totalAmount ?? 0);
    const now = new Date();
    const ttlMs = ticketReservationTtlMs();
    const [classRows, paidRows, pendingRows, collections, refundReviews, credentialLogs, admittedScans, gateGroups] =
      await Promise.all([
        prisma.ticket.findMany({
          where: ticketWhere,
          orderBy: [{ name: "asc" }, { id: "asc" }],
          skip: window.skip,
          take: window.limit,
          select: {
            id: true,
            name: true,
            offerClass: true,
            soldCount: true,
            maxQuantity: true,
            price: true,
          },
        }),
        prisma.ticketOrder.findMany({
          where: { eventId, status: "PAID" },
          select: {
            quantity: true,
            totalAmount: true,
            createdAt: true,
            ticket: { select: { price: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 500,
        }),
        prisma.ticketOrder.findMany({
          where: { eventId, status: "PENDING" },
          select: { totalAmount: true, createdAt: true },
          take: 500,
        }),
        prisma.payment.aggregate({
          where: { status: "SUCCESSFUL", ticketOrder: { eventId } },
          _sum: { amount: true },
        }),
        prisma.paymentLog.count({
          where: { action: "TICKET_RECONCILIATION", payment: { ticketOrder: { eventId } } },
        }),
        prisma.eventActivityLog.findMany({
          where: { eventId, action: "ticket.credential", entity: "QrCode" },
          select: { entityId: true },
          distinct: ["entityId"],
          take: 2000,
        }),
        prisma.qrScan.findMany({
          where: { eventId, result: "VALID", qrCode: { type: "ticket" } },
          select: { qrCodeId: true },
          distinct: ["qrCodeId"],
          take: 2000,
        }),
        prisma.qrScan.findMany({
          where: { eventId, result: "VALID", qrCode: { type: "ticket" } },
          select: { gate: true, qrCodeId: true },
          distinct: ["qrCodeId"],
          take: 2000,
        }),
      ]);
    const credentialIds = credentialLogs
      .map((row) => row.entityId)
      .filter((id): id is string => Boolean(id));
    const issuedAdmissions =
      credentialIds.length === 0
        ? 0
        : await prisma.qrCode.count({ where: { id: { in: credentialIds }, isRevoked: false } });
    const discountAmount = paidRows.reduce(
      (sum, row) => sum + discountFromChargedPrice(Number(row.ticket.price), row.quantity, Number(row.totalAmount)),
      0
    );
    const activeReservations = pendingRows.filter(
      (row) => !isPendingReservationExpired(row.createdAt, now, ttlMs)
    ).length;
    const classItems = classRows.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      offerClass: ticket.offerClass,
      soldCount: ticket.soldCount,
      maxQuantity: ticket.maxQuantity,
      price: Number(ticket.price),
    }));
    const salesByClass = paginatedResult(classItems, ticketTotal, window.page, window.limit);
    const dayCountRows = await prisma.$queryRaw<Array<{ total: number | bigint }>>`
      SELECT COUNT(DISTINCT substr("createdAt", 1, 10)) AS total
      FROM ticket_orders
      WHERE "eventId" = ${eventId} AND "status" = 'PAID'
    `;
    const dayTotal = Math.max(0, Math.floor(Number(dayCountRows[0]?.total ?? 0)) || 0);
    const dateWindow = listWindow(datePage, SALES_DATE_LIMIT, dayTotal);
    const dayRows = await prisma.$queryRaw<Array<{ day: string | null; orders: number | bigint; amount: unknown }>>`
      SELECT substr("createdAt", 1, 10) AS day,
             COUNT(*) AS orders,
             SUM("totalAmount") AS amount
      FROM ticket_orders
      WHERE "eventId" = ${eventId} AND "status" = 'PAID'
      GROUP BY substr("createdAt", 1, 10)
      ORDER BY day DESC
      LIMIT ${dateWindow.limit} OFFSET ${dateWindow.skip}
    `;
    const dayItems = dayRows.flatMap((row) => {
      if (!row.day) return [];
      const ordersOnDay = Number(row.orders);
      const amount = Number(row.amount ?? 0);
      return [{
        day: row.day,
        orders: Number.isFinite(ordersOnDay) ? ordersOnDay : 0,
        amount: Number.isFinite(amount) ? amount : 0,
      }];
    });
    const salesByDate = paginatedResult(dayItems, dayTotal, dateWindow.page, dateWindow.limit);
    const channelCountRows = await prisma.$queryRaw<Array<{ total: number | bigint }>>`
      SELECT COUNT(DISTINCT CASE
               WHEN "promoCode" IS NULL OR trim("promoCode") = '' THEN 'direct'
               ELSE trim("promoCode")
             END) AS total
      FROM ticket_orders
      WHERE "eventId" = ${eventId} AND "status" = 'PAID'
    `;
    const channelTotal = Math.max(0, Math.floor(Number(channelCountRows[0]?.total ?? 0)) || 0);
    const channelWindow = listWindow(channelPage, SALES_CHANNEL_LIMIT, channelTotal);
    const channelRows = await prisma.$queryRaw<Array<{ channel: string | null; orders: number | bigint }>>`
      SELECT CASE
               WHEN "promoCode" IS NULL OR trim("promoCode") = '' THEN 'direct'
               ELSE trim("promoCode")
             END AS channel,
             COUNT(*) AS orders
      FROM ticket_orders
      WHERE "eventId" = ${eventId} AND "status" = 'PAID'
      GROUP BY channel
      ORDER BY orders DESC, channel COLLATE NOCASE ASC
      LIMIT ${channelWindow.limit} OFFSET ${channelWindow.skip}
    `;
    const channelItems = channelRows.flatMap((row) => {
      const channel = row.channel?.trim();
      if (!channel) return [];
      const ordersOnChannel = Number(row.orders);
      return [{
        channel,
        orders: Number.isFinite(ordersOnChannel) ? ordersOnChannel : 0,
      }];
    });
    const salesByChannel = paginatedResult(channelItems, channelTotal, channelWindow.page, channelWindow.limit);
    const commandCenter = buildTicketCommandCenter({
      grossSales,
      refundedSales,
      discountAmount,
      pendingPaymentAmount: pendingRows.reduce((sum, row) => sum + Number(row.totalAmount), 0),
      pendingPaymentCount: pendingOrders,
      cancelledOrderCount: cancelledOrders,
      expiredOrderCount: expiredOrders,
      successfulCollections: Number(collections._sum.amount ?? 0),
      refundRequiredCases: refundReviews,
      issuedAdmissions,
      activeReservations,
      checkedInGuests: admittedScans.filter((row) => row.qrCodeId).length,
      remainingInventory,
      classPerformance: classItems.map((ticket) => ({
        name: ticket.name,
        offerClass: ticket.offerClass,
        sold: ticket.soldCount,
        capacity: ticket.maxQuantity,
        remaining: ticket.maxQuantity == null ? null : Math.max(0, ticket.maxQuantity - ticket.soldCount),
      })),
      salesOverTime: dayItems,
      gateActivity: gateCounts(gateGroups),
      salesChannels: channelItems,
      salesChannelsComplete: true,
      issuedAdmissionsComplete: credentialLogs.length < 2000,
    });

    return {
      ticketTypes: ticketTotal,
      totalOrders: orders,
      paidOrders,
      pendingOrders,
      cancelledOrders,
      expiredOrders,
      totalSold,
      totalCapacity: totalCapacity || null,
      revenueGhs: grossSales,
      grossSales,
      refundedSales,
      netSales: commandCenter.netSales,
      issuanceAllowance: eventPackage?.package?.ticketLimit ?? null,
      fees: null,
      commandCenter,
      salesByClass,
      salesByDate,
      salesByChannel,
      tickets: salesByClass.items,
    };
  }

  async purchaseTicket(input: PurchaseTicketInput) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: input.ticketId },
      select: { eventId: true },
    });
    if (!ticket) throw new Error("Ticket not found");
    return withTicketGate(`event:${ticket.eventId}`, () =>
      withTicketGate(input.ticketId, () => this.purchaseTicketOnce(input))
    );
  }

  private async purchaseTicketOnce(input: PurchaseTicketInput) {
    if (input.promoCode) {
      const ticketMeta = await prisma.ticket.findUnique({
        where: { id: input.ticketId },
        select: { eventId: true },
      });
      if (ticketMeta) await ensureTicketPromosImported(ticketMeta.eventId);
    }
    return prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { id: input.ticketId },
        include: { event: { include: { package: { select: { ticketLimit: true } } } } },
      });

      if (!ticket) throw new Error("Ticket not found");
      if (ticket.status === "CANCELLED") throw new Error("This ticket type is no longer available");
      if (ticket.status !== "PAID") throw new Error("This ticket is not yet available for purchase");
      if (!Number.isFinite(input.quantity) || input.quantity < 1) {
        throw new Error("Quantity must be at least 1");
      }
      // TIX-1: explicit pause/close/sold-out blocks; legacy PAID+DRAFT remains sellable
      if (ticket.inventoryState === "PAUSED") throw new Error("This ticket offer is paused");
      if (ticket.inventoryState === "SOLD_OUT") throw new Error("Sold out");
      if (ticket.inventoryState === "CLOSED") throw new Error("Sales closed");
      if (ticket.inventoryState === "ON_SALE") {
        const { ticketOfferService } = await import("@/services/tickets/ticket-offer.service");
        ticketOfferService.assertPurchasable(ticket, input.quantity);
      }

      await expireStaleHoldsForTicket(tx, ticket.id);
      await assertEventCapacity(tx, ticket, input.quantity, input.buyerEmail);

      const pending = await tx.ticketOrder.aggregate({
        where: { ticketId: ticket.id, status: "PENDING" },
        _sum: { quantity: true },
      });
      const held = ticket.soldCount + Number(pending._sum.quantity ?? 0);
      if (!hasInventory(held, ticket.maxQuantity, input.quantity)) {
        throw new Error("Not enough tickets available");
      }

      const unitMinor = decimalToMinorUnits(ticket.price, ticket.currency);
      let totalMinor = unitMinor * input.quantity;
      let appliedPromo: string | undefined;

      if (input.promoCode) {
        const promo = await validateTicketPromo(ticket.eventId, input.promoCode, tx);
        if (!promo) throw new Error("Invalid or expired promo code");
        totalMinor = applyPromoDiscountMinor(totalMinor, promo);
        appliedPromo = promo.code;
      }

      const isFree = totalMinor === 0;
      const totalAmount = new Prisma.Decimal(minorToDecimalString(totalMinor, ticket.currency));

      const order = await tx.ticketOrder.create({
        data: {
          eventId: ticket.eventId,
          ticketId: ticket.id,
          userId: input.userId,
          buyerName: input.buyerName,
          buyerEmail: input.buyerEmail,
          buyerPhone: input.buyerPhone,
          quantity: input.quantity,
          totalAmount,
          currency: ticket.currency,
          promoCode: appliedPromo ?? "direct",
          status: isFree ? "PAID" : "PENDING",
        },
      });
      const retrievalKey = newRetrievalKey();
      await recordReservationKey(tx, ticket.eventId, order.id, retrievalKey);

      if (isFree) {
        if (ticket.maxQuantity != null) {
          const claimed = await tx.ticket.updateMany({
            where: {
              id: ticket.id,
              soldCount: { lte: ticket.maxQuantity - input.quantity },
            },
            data: { soldCount: { increment: input.quantity } },
          });
          if (claimed.count === 0) throw new Error("Not enough tickets available");
        } else {
          await tx.ticket.update({
            where: { id: ticket.id },
            data: { soldCount: { increment: input.quantity } },
          });
        }
      }

      if (isFree && appliedPromo) {
        await incrementPromoUse(ticket.eventId, appliedPromo, tx, {
          userId: input.userId,
          orderId: order.id,
        });
      }

      return { order, ticket, isFree, appliedPromo, totalAmount, retrievalKey };
    }, TICKET_TX).then(async ({ order, isFree, totalAmount, retrievalKey }) => {
      const credentials = isFree ? await issueOrderCredentials(order) : [];
      return {
        order,
        requiresPayment: !isFree,
        totalAmount: Number(totalAmount),
        retrievalKey,
        credentials: credentials.map((credential) => ({
          serial: credential.serial,
          dataUrl: credential.dataUrl,
        })),
      };
    });
  }

  async confirmPurchase(orderId: string) {
    const cutoff = new Date(Date.now() - ticketReservationTtlMs());
    const expired = await prisma.ticketOrder.updateMany({
      where: { id: orderId, status: "PENDING", createdAt: { lte: cutoff } },
      data: { status: "EXPIRED" },
    });
    if (expired.count > 0) {
      throw new Error("This reservation has expired");
    }

    const claimed = await prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findUnique({
        where: { id: orderId },
        include: { ticket: { include: { event: { include: { package: { select: { ticketLimit: true } } } } } } },
      });
      if (!order) throw new Error("Order not found");
      if (isClosedTicketOrder(order.status)) {
        throw new Error("This order can no longer be confirmed");
      }
      if (order.status === "PENDING" && isPendingReservationExpired(order.createdAt)) {
        throw new Error("This reservation has expired");
      }
      if (isSettledTicketOrder(order.status)) {
        return { order, minted: false as const };
      }

      const claimedOrder = await tx.ticketOrder.updateMany({
        where: { id: orderId, status: "PENDING" },
        data: { status: "PAID" },
      });
      if (claimedOrder.count === 0) {
        const latest = await tx.ticketOrder.findUnique({ where: { id: orderId }, include: { ticket: true } });
        return { order: latest ?? order, minted: false as const };
      }

      await assertEventCapacity(tx, order.ticket, order.quantity, order.buyerEmail, order.id);

      const maxQuantity = order.ticket.maxQuantity;
      if (maxQuantity != null) {
        const stock = await tx.ticket.updateMany({
          where: {
            id: order.ticketId,
            soldCount: { lte: maxQuantity - order.quantity },
          },
          data: { soldCount: { increment: order.quantity } },
        });
        if (stock.count === 0) {
          await tx.ticketOrder.update({
            where: { id: orderId },
            data: { status: "CANCELLED" },
          });
          throw new Error("Not enough tickets available");
        }
      } else {
        await tx.ticket.update({
          where: { id: order.ticketId },
          data: { soldCount: { increment: order.quantity } },
        });
      }

      if (order.promoCode && order.promoCode !== "direct") {
        await incrementPromoUse(order.eventId, order.promoCode, tx, {
          userId: order.userId,
          orderId: order.id,
        });
      }

      const paid = await tx.ticketOrder.findUnique({
        where: { id: orderId },
        include: { ticket: true },
      });
      return { order: paid ?? order, minted: true as const };
    }, TICKET_TX);

    const credentials = claimed.minted
      ? await issueOrderCredentials(claimed.order)
      : await loadOrderCredentials(claimed.order.eventId, claimed.order.id);
    const qrUrls = credentials.map((credential) => credential.dataUrl).filter((url): url is string => Boolean(url));

    return {
      order: claimed.order,
      qrDataUrl: qrUrls[0],
      qrDataUrls: qrUrls,
      credentials: credentials.map((credential) => ({ serial: credential.serial, dataUrl: credential.dataUrl })),
      alreadyPaid: !claimed.minted,
    };
  }

  async cancelOrder(orderId: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findUnique({ where: { id: orderId } });
      if (!order) throw new Error("Order not found");
      if (!canCancelTicketOrder(order.status)) {
        throw new Error("Only unpaid pending orders can be cancelled");
      }
      const claimed = await tx.ticketOrder.updateMany({
        where: { id: orderId, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      if (claimed.count === 0) {
        throw new Error("This order can no longer be cancelled");
      }
      return tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
    });
  }

  /** Buyer cancellation of their own unpaid reservation. Does not refund a paid ticket. */
  async cancelOwnPendingOrder(orderId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findUnique({ where: { id: orderId } });
      if (!order || order.userId !== userId) throw new Error("Order not found");
      if (!canCancelTicketOrder(order.status)) {
        throw new Error("Only unpaid pending orders can be cancelled");
      }
      const claimed = await tx.ticketOrder.updateMany({
        where: { id: orderId, userId, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      if (claimed.count === 0) {
        throw new Error("This order can no longer be cancelled");
      }
      return tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
    });
  }

  /**
   * Marks a paid order refunded and releases inventory.
   * Does not call Paystack or Hubtel. Provider refunds stay off until explicitly approved.
   */
  async refundOrder(orderId: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findUnique({ where: { id: orderId } });
      if (!order) throw new Error("Order not found");
      if (!canRefundTicketOrder(order.status)) {
        throw new Error("Only paid unused orders can be refunded");
      }
      const credentialIds = await assertUnusedIssuedCredentials(tx, order.eventId, orderId);
      const claimed = await tx.ticketOrder.updateMany({
        where: { id: orderId, status: "PAID" },
        data: { status: "REFUNDED" },
      });
      if (claimed.count === 0) {
        throw new Error("This order can no longer be refunded");
      }
      await revokeCredentialIds(tx, order.eventId, credentialIds);
      if (refundReleasesInventory(order.status) && order.quantity > 0) {
        await tx.ticket.update({
          where: { id: order.ticketId },
          data: { soldCount: { decrement: order.quantity } },
        });
        await tx.ticket.updateMany({
          where: { id: order.ticketId, soldCount: { lt: 0 } },
          data: { soldCount: 0 },
        });
      }

      const payment = await tx.payment.findFirst({
        where: { ticketOrderId: orderId, status: "SUCCESSFUL" },
        orderBy: { createdAt: "desc" },
      });
      if (payment) {
        await postTicketRefund(
          {
            eventId: order.eventId,
            orderId,
            paymentId: payment.id,
            currency: payment.currency,
          },
          tx
        );
      }

      return tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
    });
  }

  async transferOrder(
    orderId: string,
    next: { buyerName: string; buyerEmail?: string; buyerPhone?: string }
  ) {
    const name = next.buyerName.trim();
    if (name.length < 2) throw new Error("New ticket holder name is required");
    return prisma.$transaction(async (tx) => {
      const located = await tx.ticketOrder.findUnique({
        where: { id: orderId },
        select: { id: true },
      });
      if (!located) throw new Error("Order not found");
      // Lock the order so two transfers cannot both mint a replacement set.
      await tx.ticketOrder.update({
        where: { id: orderId },
        data: { updatedAt: new Date() },
      });
      const order = await tx.ticketOrder.findUnique({
        where: { id: orderId },
        include: { ticket: { select: { eligibilityJson: true } } },
      });
      if (!order) throw new Error("Order not found");
      if (!transfersAllowed(order.ticket.eligibilityJson)) {
        throw new Error("The organizer has not allowed transfers for this ticket");
      }
      if (!canTransferTicketOrder(order.status)) {
        throw new Error("Only paid unused tickets can be transferred");
      }
      if (await orderCredentialsWereReplaced(tx, order.eventId, orderId)) {
        throw new Error("This order can no longer be transferred");
      }
      const credentialIds = await assertUnusedIssuedCredentials(tx, order.eventId, orderId);
      const claimed = await tx.ticketOrder.updateMany({
        where: { id: orderId, status: "PAID" },
        data: {
          buyerName: name,
          buyerEmail: next.buyerEmail?.trim() || order.buyerEmail,
          buyerPhone: next.buyerPhone?.trim() || order.buyerPhone,
        },
      });
      if (claimed.count === 0) {
        throw new Error("This order can no longer be transferred");
      }
      await revokeCredentialIds(tx, order.eventId, credentialIds);
      const transferred = await tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
      await replaceOrderCredentials(tx, transferred);
      return transferred;
    });
  }

  /** Stored CelePass admission for a ticket this user owns. Does not mint a QR. */
  readCelePassAdmission(userId: string, ticketId: string) {
    return loadOwnedCelePassAdmission(userId, ticketId);
  }

  async expireStalePendingOrders(now = new Date()) {
    const cutoff = new Date(now.getTime() - ticketReservationTtlMs());
    const result = await prisma.ticketOrder.updateMany({
      where: { status: "PENDING", createdAt: { lt: cutoff } },
      data: { status: "EXPIRED" },
    });
    return result.count;
  }
}

async function expireStaleHoldsForTicket(
  tx: Prisma.TransactionClient | typeof prisma,
  ticketId: string,
  now = new Date()
) {
  const ttlMs = ticketReservationTtlMs();
  await tx.ticketOrder.updateMany({
    where: {
      ticketId,
      status: "PENDING",
      createdAt: { lt: new Date(now.getTime() - ttlMs) },
    },
    data: { status: "EXPIRED" },
  });
}

export const ticketService = new TicketService();
