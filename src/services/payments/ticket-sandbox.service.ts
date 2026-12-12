import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isPendingReservationExpired } from "@/lib/tickets/lifecycle";
import {
  isTicketSandboxPayment,
  sandboxCheckoutPath,
  sandboxTicketCheckoutAllowed,
  settlementHashesMatch,
  settlementTokenHash,
  TICKET_SANDBOX_KIND,
} from "@/lib/payments/ticket-sandbox";
import { TICKET_REFUND_REVIEW } from "@/lib/payments/ticket-reconciliation";
import { listIssuedSerials, retrievalKeyMatches } from "@/services/tickets/ticket-issuance";
import { ticketService } from "@/services/tickets/ticket.service";
import { paymentService } from "@/services/payments/payment.service";

export class SandboxCheckoutError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "SandboxCheckoutError";
    this.status = status;
  }
}

export type SandboxTicketReceipt = {
  reference: string;
  paymentStatus: string;
  orderId: string;
  orderStatus: string;
  quantity: number;
  amount: number;
  currency: string;
  eventTitle: string;
  ticketName: string;
  issuedCount: number;
  serials: string[];
  reservationExpired: boolean;
  providerContacted: false;
  environment: "sandbox";
  collectedWithoutTickets: boolean;
  reconciliationReason: string | null;
};

type Metadata = Record<string, unknown>;

function metadataObject(value: unknown): Metadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Metadata;
}

function requireSandbox(): void {
  if (!sandboxTicketCheckoutAllowed()) {
    throw new SandboxCheckoutError("Sandbox ticket checkout is not enabled on this server.", 403);
  }
}

async function loadOrder(orderId: string) {
  return prisma.ticketOrder.findUnique({
    where: { id: orderId },
    include: {
      ticket: { select: { name: true } },
      event: { select: { title: true } },
    },
  });
}

async function issuedSerials(eventId: string, orderId: string) {
  return listIssuedSerials(eventId, orderId);
}

export async function readSandboxTicketCheckout(
  reference: string,
  options?: { includeSerials?: boolean }
): Promise<SandboxTicketReceipt> {
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment || !isTicketSandboxPayment(payment.metadata) || !payment.ticketOrderId) {
    throw new SandboxCheckoutError("Checkout not found", 404);
  }
  const order = await loadOrder(payment.ticketOrderId);
  if (!order) throw new SandboxCheckoutError("Checkout not found", 404);
  const review = metadataObject(payment.metadata).ticketReconciliation;
  const reconciliation =
    review && typeof review === "object" && !Array.isArray(review)
      ? (review as { outcome?: unknown; reason?: unknown; fulfilled?: unknown })
      : null;
  const serials = await issuedSerials(order.eventId, order.id);
  return {
    reference: payment.reference,
    paymentStatus: payment.status,
    orderId: order.id,
    orderStatus: order.status,
    quantity: order.quantity,
    amount: Number(order.totalAmount),
    currency: order.currency,
    eventTitle: order.event.title,
    ticketName: order.ticket.name,
    issuedCount: serials.length,
    serials: options?.includeSerials === true ? serials : [],
    reservationExpired: order.status === "PENDING" && isPendingReservationExpired(order.createdAt),
    providerContacted: false,
    environment: "sandbox",
    collectedWithoutTickets: reconciliation?.outcome === TICKET_REFUND_REVIEW && reconciliation.fulfilled === false,
    reconciliationReason: typeof reconciliation?.reason === "string" ? reconciliation.reason : null,
  };
}

export async function initializeSandboxTicketPayment(input: {
  ticketOrderId: string;
  retrievalKey: string;
}): Promise<{ reference: string; checkoutPath: string; settlementToken: string | null; alreadySettled: boolean }> {
  requireSandbox();
  const order = await loadOrder(input.ticketOrderId);
  if (!order) throw new SandboxCheckoutError("Order not found", 404);
  const keyMatches = await retrievalKeyMatches(order.eventId, order.id, input.retrievalKey);
  if (!keyMatches) throw new SandboxCheckoutError("Order not found", 404);

  const settled = await prisma.payment.findFirst({
    where: { ticketOrderId: order.id, purpose: "TICKET_PURCHASE", status: "SUCCESSFUL" },
    orderBy: { createdAt: "desc" },
  });
  if (settled && isTicketSandboxPayment(settled.metadata)) {
    return {
      reference: settled.reference,
      checkoutPath: sandboxCheckoutPath(settled.reference),
      settlementToken: null,
      alreadySettled: true,
    };
  }
  if (order.status !== "PENDING") {
    throw new SandboxCheckoutError("This order is not awaiting payment.", 409);
  }
  if (Number(order.totalAmount) <= 0) {
    throw new SandboxCheckoutError("This order does not require payment.", 409);
  }

  const token = crypto.randomBytes(32).toString("hex");
  const hash = settlementTokenHash(token);
  const pending = await prisma.payment.findFirst({
    where: { ticketOrderId: order.id, purpose: "TICKET_PURCHASE", status: "PENDING" },
    orderBy: { createdAt: "desc" },
  });
  if (pending && !isTicketSandboxPayment(pending.metadata)) {
    throw new SandboxCheckoutError("This order already has a provider payment.", 409);
  }
  if (pending) {
    const current = metadataObject(pending.metadata);
    await prisma.payment.update({
      where: { id: pending.id },
      data: {
        metadata: {
          ...current,
          kind: TICKET_SANDBOX_KIND,
          environment: "sandbox",
          settlementTokenHash: hash,
          providerContacted: false,
        } as Prisma.InputJsonValue,
      },
    });
    return {
      reference: pending.reference,
      checkoutPath: sandboxCheckoutPath(pending.reference),
      settlementToken: token,
      alreadySettled: false,
    };
  }

  const reference = `CEV-SBX-${crypto.randomBytes(8).toString("hex")}`;
  const payment = await prisma.payment.create({
    data: {
      userId: order.userId,
      reference,
      provider: "PAYSTACK",
      purpose: "TICKET_PURCHASE",
      amount: order.totalAmount,
      currency: order.currency,
      baseCurrency: order.currency,
      baseAmount: order.totalAmount,
      ticketOrderId: order.id,
      metadata: {
        kind: TICKET_SANDBOX_KIND,
        environment: "sandbox",
        settlementTokenHash: hash,
        providerContacted: false,
        eventId: order.eventId,
      },
    },
  });
  await prisma.paymentLog.create({
    data: {
      paymentId: payment.id,
      action: "SANDBOX_INITIALIZED",
      payload: { providerContacted: false, environment: "sandbox" },
    },
  });
  return {
    reference,
    checkoutPath: sandboxCheckoutPath(reference),
    settlementToken: token,
    alreadySettled: false,
  };
}

async function assertSandboxSession(reference: string, token: string) {
  requireSandbox();
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment || !isTicketSandboxPayment(payment.metadata) || !payment.ticketOrderId) {
    throw new SandboxCheckoutError("Checkout not found", 404);
  }
  const stored = metadataObject(payment.metadata).settlementTokenHash;
  const presented = settlementTokenHash(token);
  if (typeof stored !== "string" || !settlementHashesMatch(stored, presented)) {
    throw new SandboxCheckoutError("This checkout session is not verified.", 401);
  }
  return payment;
}

export async function settleSandboxTicketPayment(input: {
  reference: string;
  token: string;
  outcome: "paid" | "failed" | "cancelled";
}): Promise<SandboxTicketReceipt> {
  const payment = await assertSandboxSession(input.reference, input.token);
  const order = await loadOrder(payment.ticketOrderId!);
  if (!order) throw new SandboxCheckoutError("Checkout not found", 404);

  if (input.outcome === "cancelled") {
    if (payment.status === "SUCCESSFUL" || order.status === "PAID" || order.status === "USED") {
      throw new SandboxCheckoutError("This payment is already settled. Refund it from the orders desk.", 409);
    }
    if (order.status === "PENDING") {
      await ticketService.cancelOrder(order.id);
    }
    if (payment.status === "PENDING") {
      await paymentService.updatePaymentStatus(payment.reference, "FAILED");
    }
    return readSandboxTicketCheckout(payment.reference, { includeSerials: true });
  }

  if (input.outcome === "failed") {
    if (payment.status === "SUCCESSFUL") {
      return readSandboxTicketCheckout(payment.reference, { includeSerials: true });
    }
    if (payment.status === "PENDING") {
      await paymentService.updatePaymentStatus(payment.reference, "FAILED");
    }
    return readSandboxTicketCheckout(payment.reference, { includeSerials: true });
  }

  await paymentService.updatePaymentStatus(payment.reference, "SUCCESSFUL", { sandboxVerified: true });
  const after = await prisma.ticketOrder.findUnique({ where: { id: order.id }, select: { status: true } });
  if (after && (after.status === "PENDING" || after.status === "PAID" || after.status === "USED")) {
    try {
      await ticketService.confirmPurchase(order.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!/expired|no longer be confirmed|not enough tickets/i.test(message)) throw error;
    }
  }
  return readSandboxTicketCheckout(payment.reference, { includeSerials: true });
}
