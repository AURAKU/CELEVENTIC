import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ticketSerial } from "@/lib/tickets/commercial-campaign";
import { qrService } from "@/services/qr/qr.service";

const ISSUED_ACTION = "ticket.issued";
const RESERVATION_ACTION = "ticket.reservation";

export interface IssuedTicketCredential {
  qrCodeId: string;
  serial: string;
  dataUrl?: string;
}

export function newRetrievalKey(): string {
  return randomBytes(18).toString("base64url");
}

export function retrievalKeyHash(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

function hashesMatch(stored: string, presented: string): boolean {
  const left = Buffer.from(stored);
  const right = Buffer.from(presented);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readCredentialIds(details: Prisma.JsonValue | null): Array<{ qrCodeId: string; serial: string }> {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const credentials = (details as { credentials?: unknown }).credentials;
  if (!Array.isArray(credentials)) return [];
  return credentials.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { qrCodeId?: unknown; serial?: unknown };
    if (typeof row.qrCodeId !== "string" || typeof row.serial !== "string") return [];
    return [{ qrCodeId: row.qrCodeId, serial: row.serial }];
  });
}

export async function recordReservationKey(
  tx: Prisma.TransactionClient,
  eventId: string,
  orderId: string,
  retrievalKey: string
) {
  await tx.eventActivityLog.create({
    data: {
      eventId,
      action: RESERVATION_ACTION,
      entity: "TicketOrder",
      entityId: orderId,
      details: { retrievalKeyHash: retrievalKeyHash(retrievalKey) },
    },
  });
}

export async function retrievalKeyMatches(eventId: string, orderId: string, key: string): Promise<boolean> {
  if (!key.trim()) return false;
  const log = await prisma.eventActivityLog.findFirst({
    where: { eventId, action: RESERVATION_ACTION, entity: "TicketOrder", entityId: orderId },
    orderBy: { createdAt: "asc" },
  });
  if (!log?.details || typeof log.details !== "object" || Array.isArray(log.details)) return false;
  const stored = (log.details as { retrievalKeyHash?: unknown }).retrievalKeyHash;
  if (typeof stored !== "string") return false;
  return hashesMatch(stored, retrievalKeyHash(key));
}

async function renderCredentials(
  eventId: string,
  listed: Array<{ qrCodeId: string; serial: string }>
): Promise<IssuedTicketCredential[]> {
  if (listed.length === 0) return [];
  const rows = await prisma.qrCode.findMany({
    where: { id: { in: listed.map((item) => item.qrCodeId) }, eventId },
    select: { id: true, token: true, isRevoked: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const rendered: IssuedTicketCredential[] = [];
  for (const item of listed) {
    const row = byId.get(item.qrCodeId);
    if (!row || row.isRevoked) continue;
    rendered.push({
      qrCodeId: row.id,
      serial: item.serial,
      dataUrl: await qrService.generateBrandedVerifyQr(eventId, row.token),
    });
  }
  return rendered;
}

/** Reads credentials already issued to this order. Does not mint. */
export async function loadOrderCredentials(eventId: string, orderId: string): Promise<IssuedTicketCredential[]> {
  const log = await prisma.eventActivityLog.findFirst({
    where: { eventId, action: ISSUED_ACTION, entity: "TicketOrder", entityId: orderId },
    orderBy: { createdAt: "asc" },
  });
  if (!log) return [];
  return renderCredentials(eventId, readCredentialIds(log.details));
}

/**
 * Mints one credential per admission unit the first time an order is settled.
 * A later call returns the same rows.
 */
export async function issueOrderCredentials(order: {
  id: string;
  eventId: string;
  ticketId: string;
  quantity: number;
}): Promise<IssuedTicketCredential[]> {
  const existing = await prisma.eventActivityLog.findFirst({
    where: { eventId: order.eventId, action: ISSUED_ACTION, entity: "TicketOrder", entityId: order.id },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return renderCredentials(order.eventId, readCredentialIds(existing.details));

  const minted: Array<{ qrCodeId: string; serial: string }> = [];
  for (let index = 0; index < order.quantity; index += 1) {
    const created = await qrService.createTicketQr(order.eventId, order.ticketId, { rotateClassToken: false });
    minted.push({ qrCodeId: created.qrCode.id, serial: ticketSerial(created.qrCode.id) });
  }
  await prisma.eventActivityLog.create({
    data: {
      eventId: order.eventId,
      action: ISSUED_ACTION,
      entity: "TicketOrder",
      entityId: order.id,
      details: { credentials: minted },
    },
  });
  return renderCredentials(order.eventId, minted);
}
