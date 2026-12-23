import { prisma } from "@/lib/prisma";
import { getAppUrlFromEnv } from "@/lib/app-url";
import {
  createTicketDeliveryStore,
  deliverTicketMessage,
  recoverFailedTicketDelivery,
  type CapturedTicketDelivery,
  type TicketDeliveryChannel,
  type TicketDeliveryRecord,
} from "@/lib/tickets/delivery";
import { retrievalKeyMatches } from "@/services/tickets/ticket-issuance";

const DELIVERY_ACTION = "ticket.delivery";

function readRecord(details: unknown, orderId: string): TicketDeliveryRecord | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const row = details as {
    idempotencyKey?: unknown;
    channel?: unknown;
    status?: unknown;
    attempts?: unknown;
    logText?: unknown;
  };
  if (row.channel !== "email" && row.channel !== "sms" && row.channel !== "whatsapp" && row.channel !== "in_app" && row.channel !== "retrieval_link") {
    return null;
  }
  if (row.status !== "sent" && row.status !== "failed") return null;
  if (typeof row.idempotencyKey !== "string" || typeof row.logText !== "string" || typeof row.attempts !== "number") {
    return null;
  }
  return {
    idempotencyKey: row.idempotencyKey,
    orderId,
    channel: row.channel,
    status: row.status,
    attempts: row.attempts,
    logText: row.logText,
  };
}

export async function sendOrderTicketDelivery(input: {
  orderId: string;
  channel: TicketDeliveryChannel;
  retrievalKey?: string;
  userId?: string;
  destination?: string;
  recover?: boolean;
  provider?: (message: CapturedTicketDelivery) => "ok" | "fail";
}) {
  const order = await prisma.ticketOrder.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      eventId: true,
      userId: true,
      status: true,
      buyerName: true,
      event: { select: { title: true } },
    },
  });
  if (!order) throw new Error("Order not found");
  const ownsAccount = Boolean(input.userId && order.userId === input.userId);
  const ownsKey = input.retrievalKey
    ? await retrievalKeyMatches(order.eventId, order.id, input.retrievalKey)
    : false;
  if (!ownsAccount && !ownsKey) throw new Error("Order not found");
  if (order.status !== "PAID" && order.status !== "USED") {
    throw new Error("Tickets are not ready to send");
  }

  const prior = await prisma.eventActivityLog.findMany({
    where: { eventId: order.eventId, action: DELIVERY_ACTION, entity: "TicketOrder", entityId: order.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { details: true },
  });
  const existing = prior
    .map((row) => readRecord(row.details, order.id))
    .find((row) => row?.channel === input.channel) ?? null;

  const store = createTicketDeliveryStore();
  if (existing) store.records.set(existing.idempotencyKey, existing);
  if (input.recover) recoverFailedTicketDelivery(store, order.id, input.channel);

  const result = deliverTicketMessage(
    store,
    {
      orderId: order.id,
      eventTitle: order.event.title,
      holderName: order.buyerName,
      channel: input.channel,
      destination: input.destination,
      retrievalKey: ownsKey ? input.retrievalKey : undefined,
      appOrigin: getAppUrlFromEnv(),
    },
    input.provider
  );

  if (!result.duplicate) {
    await prisma.eventActivityLog.create({
      data: {
        eventId: order.eventId,
        userId: input.userId,
        action: DELIVERY_ACTION,
        entity: "TicketOrder",
        entityId: order.id,
        details: {
          idempotencyKey: result.record.idempotencyKey,
          channel: result.record.channel,
          status: result.record.status,
          attempts: result.record.attempts,
          logText: result.record.logText,
        },
      },
    });
    if (result.record.status === "sent" && input.channel === "in_app" && order.userId) {
      await prisma.notification.create({
        data: {
          userId: order.userId,
          title: "Your tickets are ready",
          message: result.record.logText,
          type: "ticket.delivery",
          link: `/tickets/orders/${order.id}`,
        },
      });
    }
  }

  return {
    status: result.record.status,
    attempts: result.record.attempts,
    duplicate: result.duplicate,
    channel: result.record.channel,
  };
}
