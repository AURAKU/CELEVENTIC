import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ISSUED_CREDENTIAL_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";
import { QR_TYPES } from "@/lib/qr/qr-types";
import { generateToken } from "@/lib/utils";
import { credentialLogKind } from "@/lib/tickets/admission-gate";
import { ticketSerial } from "@/lib/tickets/commercial-campaign";
import { qrService } from "@/services/qr/qr.service";

const ISSUED_ACTION = "ticket.issued";
const CREDENTIAL_ACTION = "ticket.credential";
const RESERVATION_ACTION = "ticket.reservation";

export interface IssuedTicketCredential {
  qrCodeId: string;
  serial: string;
  dataUrl?: string;
  /** True when this credential already has a valid scan. Sibling credentials stay unaffected. */
  admitted?: boolean;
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

/**
 * Newest issuance log wins. Admitted counts only credentials in that log
 * that already have a valid scan. Older replacement sets are ignored.
 */
export function summarizeIssuedLogs(
  logs: { entityId: string | null; details: Prisma.JsonValue | null }[],
  admittedIds: ReadonlySet<string>
): Map<string, { issued: number; admitted: number }> {
  const progress = new Map<string, { issued: number; admitted: number }>();
  for (const log of logs) {
    if (!log.entityId || progress.has(log.entityId)) continue;
    const credentials = readCredentialIds(log.details);
    progress.set(log.entityId, {
      issued: credentials.length,
      admitted: credentials.filter((row) => admittedIds.has(row.qrCodeId)).length,
    });
  }
  return progress;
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
  const ids = listed.map((item) => item.qrCodeId);
  const rows = await prisma.qrCode.findMany({
    where: { id: { in: ids }, eventId },
    select: { id: true, token: true, isRevoked: true },
  });
  const admitted = await prisma.qrScan.findMany({
    where: { qrCodeId: { in: ids }, result: "VALID" },
    select: { qrCodeId: true },
  });
  const admittedIds = new Set(admitted.map((scan) => scan.qrCodeId).filter((id): id is string => Boolean(id)));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const rendered: IssuedTicketCredential[] = [];
  for (const item of listed) {
    const row = byId.get(item.qrCodeId);
    if (!row || row.isRevoked) continue;
    rendered.push({
      qrCodeId: row.id,
      serial: item.serial,
      admitted: admittedIds.has(row.id),
      dataUrl: await qrService.generateBrandedVerifyQr(eventId, row.token),
    });
  }
  return rendered;
}

async function latestIssuedLog(tx: Prisma.TransactionClient | typeof prisma, eventId: string, orderId: string) {
  return tx.eventActivityLog.findFirst({
    where: { eventId, action: ISSUED_ACTION, entity: "TicketOrder", entityId: orderId },
    orderBy: { createdAt: "desc" },
  });
}

async function mintCredentialRows(
  tx: Prisma.TransactionClient,
  order: { id: string; eventId: string; ticketId: string; quantity: number },
  replaced: boolean
) {
  const { lookupActiveDesignStamp, withDesignStamp } = await import(
    "@/services/tickets/order-design-binding"
  );
  const designStamp = await lookupActiveDesignStamp(tx, order.eventId, order.ticketId);
  const minted: Array<{ qrCodeId: string; serial: string }> = [];
  for (let index = 0; index < order.quantity; index += 1) {
    const qrCode = await tx.qrCode.create({
      data: {
        eventId: order.eventId,
        ticketId: order.ticketId,
        token: generateToken(24),
        type: QR_TYPES.TICKET,
      },
    });
    minted.push({ qrCodeId: qrCode.id, serial: ticketSerial(qrCode.id) });
    await tx.eventActivityLog.create({
      data: {
        eventId: order.eventId,
        action: CREDENTIAL_ACTION,
        entity: "QrCode",
        entityId: qrCode.id,
        details: withDesignStamp({ orderId: order.id }, designStamp),
      },
    });
  }
  await tx.eventActivityLog.create({
    data: {
      eventId: order.eventId,
      action: ISSUED_ACTION,
      entity: "TicketOrder",
      entityId: order.id,
      details: withDesignStamp(
        { credentials: minted, ...(replaced ? { replaced: true } : {}) },
        designStamp
      ),
    },
  });
  return minted;
}

/** Admission progress for one page of orders. The class token is not consulted. */
export async function admissionProgressForOrders(eventId: string, orderIds: string[]) {
  const unique = [...new Set(orderIds)];
  if (unique.length === 0) return new Map<string, { issued: number; admitted: number }>();
  const logs = await prisma.eventActivityLog.findMany({
    where: { eventId, action: ISSUED_ACTION, entity: "TicketOrder", entityId: { in: unique } },
    orderBy: { createdAt: "desc" },
    select: { entityId: true, details: true },
  });
  const seen = new Set<string>();
  const credentialIds: string[] = [];
  for (const log of logs) {
    if (!log.entityId || seen.has(log.entityId)) continue;
    seen.add(log.entityId);
    for (const row of readCredentialIds(log.details)) credentialIds.push(row.qrCodeId);
  }
  const admitted =
    credentialIds.length === 0
      ? []
      : await prisma.qrScan.findMany({
          where: { qrCodeId: { in: [...new Set(credentialIds)] }, result: "VALID" },
          select: { qrCodeId: true },
          distinct: ["qrCodeId"],
        });
  const admittedIds = new Set(admitted.map((row) => row.qrCodeId).filter((id): id is string => Boolean(id)));
  return summarizeIssuedLogs(logs, admittedIds);
}

/** Human-readable serials for active credentials. Does not load or render admission tokens. */
export async function listIssuedSerials(eventId: string, orderId: string): Promise<string[]> {
  const log = await latestIssuedLog(prisma, eventId, orderId);
  if (!log) return [];
  const listed = readCredentialIds(log.details);
  if (listed.length === 0) return [];
  const rows = await prisma.qrCode.findMany({
    where: { id: { in: listed.map((item) => item.qrCodeId) }, eventId, isRevoked: false },
    select: { id: true },
  });
  const active = new Set(rows.map((row) => row.id));
  return listed.filter((item) => active.has(item.qrCodeId)).map((item) => item.serial);
}

/** Latest issued rows for this order. Revoked credentials are omitted by the renderer. Does not mint. */
export async function loadOrderCredentials(eventId: string, orderId: string): Promise<IssuedTicketCredential[]> {
  const log = await latestIssuedLog(prisma, eventId, orderId);
  if (!log) return [];
  return renderCredentials(eventId, readCredentialIds(log.details));
}

export type IssuedCredentialPageItem = {
  serial: string;
  dataUrl?: string;
  admitted: boolean;
};

/**
 * One page of credentials already issued to an order, for the guest retrieve list.
 * Count first, then the window. An empty order stays on page 1. A page past the
 * end clamps to the last page. Revoked credentials stay off the list. Does not mint.
 */
export async function listIssuedCredentialPage(eventId: string, orderId: string, page = 1) {
  const log = await latestIssuedLog(prisma, eventId, orderId);
  const listed = readCredentialIds(log?.details ?? null);
  if (!log || listed.length === 0) {
    const window = listWindow(page, ISSUED_CREDENTIAL_LIMIT, 0);
    return paginatedResult<IssuedCredentialPageItem>([], 0, window.page, window.limit);
  }

  const where = {
    id: { in: listed.map((item) => item.qrCodeId) },
    eventId,
    isRevoked: false,
  };
  const total = await prisma.qrCode.count({ where });
  const window = listWindow(page, ISSUED_CREDENTIAL_LIMIT, total);
  const rows = await prisma.qrCode.findMany({
    where,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: window.skip,
    take: window.limit,
    select: { id: true },
  });
  const serialById = new Map(listed.map((item) => [item.qrCodeId, item.serial]));
  const issuedOrder = new Map(listed.map((item, index) => [item.qrCodeId, index]));
  const slice = rows
    .map((row) => ({
      qrCodeId: row.id,
      serial: serialById.get(row.id) ?? ticketSerial(row.id),
    }))
    .sort((a, b) => (issuedOrder.get(a.qrCodeId) ?? 0) - (issuedOrder.get(b.qrCodeId) ?? 0));
  const rendered = await renderCredentials(eventId, slice);
  return paginatedResult(
    rendered.map((credential) => ({
      serial: credential.serial,
      dataUrl: credential.dataUrl,
      admitted: Boolean(credential.admitted),
    })),
    total,
    window.page,
    window.limit
  );
}

/**
 * The order behind one issued admission QR.
 * Returns null when this QR was not minted by commercial issuance.
 */
export async function credentialOrderForQr(
  eventId: string,
  qrCodeId: string
): Promise<{ orderId: string | null; status: string | null } | null> {
  const link = await prisma.eventActivityLog.findFirst({
    where: { eventId, action: CREDENTIAL_ACTION, entity: "QrCode", entityId: qrCodeId },
    orderBy: { createdAt: "desc" },
    select: { details: true },
  });
  if (!link?.details || typeof link.details !== "object" || Array.isArray(link.details)) return null;
  const kind = credentialLogKind(link.details);
  if (kind === "design-studio") return { orderId: null, status: null };
  if (kind !== "order") return null;
  const orderId = (link.details as { orderId?: unknown }).orderId;
  if (typeof orderId !== "string") return null;
  const order = await prisma.ticketOrder.findFirst({
    where: { id: orderId, eventId },
    select: { status: true },
  });
  return { orderId, status: order?.status ?? null };
}

/** Marks one design-studio QR as its own admission pass. The token stays on QrCode. */
export async function recordDesignStudioCredential(eventId: string, qrCodeId: string) {
  await prisma.eventActivityLog.create({
    data: {
      eventId,
      action: CREDENTIAL_ACTION,
      entity: "QrCode",
      entityId: qrCodeId,
      details: { designStudio: true },
    },
  });
}

/**
 * Order status for one issued admission QR.
 * Returns null when the QR was not minted by commercial issuance.
 */
export async function issuedOrderStatusForQr(eventId: string, qrCodeId: string): Promise<string | null> {
  const linked = await credentialOrderForQr(eventId, qrCodeId);
  return linked?.status ?? null;
}

/** Refuses refund and transfer once any credential on the latest issuance has been admitted. */
export async function assertUnusedIssuedCredentials(
  tx: Prisma.TransactionClient,
  eventId: string,
  orderId: string
): Promise<string[]> {
  const log = await latestIssuedLog(tx, eventId, orderId);
  const ids = readCredentialIds(log?.details ?? null).map((row) => row.qrCodeId);
  if (ids.length === 0) return [];
  // Gate check-in writes result VALID without the qr_portal: prefix.
  // Portal resolveScan also logs VALID for URL routing; that is not admission.
  const admitted = await tx.qrScan.findFirst({
    where: {
      qrCodeId: { in: ids },
      result: "VALID",
      NOT: { gate: { startsWith: "qr_portal:" } },
    },
    select: { id: true },
  });
  if (admitted) throw new Error("This ticket has already been admitted");
  return ids;
}

export async function revokeCredentialIds(tx: Prisma.TransactionClient, eventId: string, ids: string[]) {
  if (ids.length === 0) return;
  await tx.qrCode.updateMany({
    where: { id: { in: ids }, eventId, isRevoked: false },
    data: { isRevoked: true, revokedAt: new Date() },
  });
}

/** Mints a replacement set. The caller revokes the previous tokens in the same transaction. */
export async function replaceOrderCredentials(
  tx: Prisma.TransactionClient,
  order: { id: string; eventId: string; ticketId: string; quantity: number }
) {
  return mintCredentialRows(tx, order, true);
}

/** True when the newest issuance is already a replacement set. */
export async function orderCredentialsWereReplaced(
  tx: Prisma.TransactionClient,
  eventId: string,
  orderId: string
): Promise<boolean> {
  const log = await latestIssuedLog(tx, eventId, orderId);
  if (!log?.details || typeof log.details !== "object" || Array.isArray(log.details)) return false;
  return (log.details as { replaced?: unknown }).replaced === true;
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
  const listed = await prisma.$transaction(async (tx) => {
    // Lock the order row so two confirmations cannot both observe an empty issuance log.
    await tx.ticketOrder.update({
      where: { id: order.id },
      data: { updatedAt: new Date() },
    });
    const existing = await latestIssuedLog(tx, order.eventId, order.id);
    const already = readCredentialIds(existing?.details ?? null);
    if (already.length > 0) return already;
    return mintCredentialRows(tx, order, false);
  });
  return renderCredentials(order.eventId, listed);
}
