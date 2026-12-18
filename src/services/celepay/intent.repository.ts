/**
 * SQLite persistence for a CelePay payment-intent draft.
 * Rows written here are not ledger lines and do not record a money movement.
 */

import { prisma } from "@/lib/prisma";
import {
  CELEPAY_INTENT_CURRENCY,
  isCelePayIntentNamespace,
  type CelePayIntentRecord,
  type CelePayIntentRepository,
  type CelePayIntentStatus,
} from "@/services/celepay/intent.service";

const intentSelect = {
  id: true,
  ownerUserId: true,
  recipientUserId: true,
  amountMinor: true,
  currency: true,
  namespace: true,
  status: true,
  expiresAt: true,
  createdAt: true,
} as const;

function asStatus(value: string): CelePayIntentStatus {
  if (value === "DRAFT" || value === "CANCELLED" || value === "SETTLED") return value;
  throw new Error("Payment intent status is invalid.");
}

function isForeignKeyError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2003");
}

function toRecord(row: {
  id: string;
  ownerUserId: string;
  recipientUserId: string;
  amountMinor: number | null;
  currency: string;
  namespace: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
}): CelePayIntentRecord {
  if (!isCelePayIntentNamespace(row.namespace)) throw new Error("Payment intent namespace is invalid.");
  if (row.currency !== CELEPAY_INTENT_CURRENCY) throw new Error("Payment intent currency is invalid.");
  if (row.amountMinor != null && (!Number.isSafeInteger(row.amountMinor) || row.amountMinor <= 0)) {
    throw new Error("Payment intent amount is invalid.");
  }
  if (row.ownerUserId === row.recipientUserId) throw new Error("Payment intent recipient is invalid.");
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    recipientUserId: row.recipientUserId,
    amountMinor: row.amountMinor,
    currency: CELEPAY_INTENT_CURRENCY,
    namespace: row.namespace,
    status: asStatus(row.status),
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export function createPrismaCelePayIntentRepository(): CelePayIntentRepository {
  return {
    async insert(record): Promise<CelePayIntentRecord | null> {
      if (record.status !== "DRAFT") throw new Error("A new payment intent must be a draft.");
      try {
        const row = await prisma.celePayPaymentIntent.create({
          data: {
            id: record.id,
            ownerUserId: record.ownerUserId,
            recipientUserId: record.recipientUserId,
            amountMinor: record.amountMinor,
            currency: record.currency,
            namespace: record.namespace,
            status: "DRAFT",
            expiresAt: new Date(record.expiresAt),
            createdAt: new Date(record.createdAt),
          },
          select: intentSelect,
        });
        return toRecord(row);
      } catch (error) {
        if (isForeignKeyError(error)) return null;
        throw error;
      }
    },

    async listByOwner(ownerUserId, query): Promise<CelePayIntentRecord[]> {
      const rows = await prisma.celePayPaymentIntent.findMany({
        where: { ownerUserId, ...(query.status ? { status: query.status } : {}) },
        orderBy: { createdAt: "desc" },
        skip: query.skip,
        take: query.take,
        select: intentSelect,
      });
      return rows.map(toRecord);
    },

    async countByOwner(ownerUserId, status): Promise<number> {
      return prisma.celePayPaymentIntent.count({
        where: { ownerUserId, ...(status ? { status } : {}) },
      });
    },

    async findOwned(ownerUserId, id): Promise<CelePayIntentRecord | null> {
      const row = await prisma.celePayPaymentIntent.findFirst({
        where: { id, ownerUserId },
        select: intentSelect,
      });
      return row ? toRecord(row) : null;
    },

    async findPayable(payerUserId, id): Promise<CelePayIntentRecord | null> {
      const row = await prisma.celePayPaymentIntent.findFirst({
        where: { id, recipientUserId: payerUserId },
        select: intentSelect,
      });
      return row ? toRecord(row) : null;
    },

    async listPayable(payerUserId, query): Promise<CelePayIntentRecord[]> {
      const rows = await prisma.celePayPaymentIntent.findMany({
        where: { recipientUserId: payerUserId, ...(query.status ? { status: query.status } : {}) },
        orderBy: { createdAt: "desc" },
        skip: query.skip,
        take: query.take,
        select: intentSelect,
      });
      return rows.map(toRecord);
    },

    async countPayable(payerUserId, status): Promise<number> {
      return prisma.celePayPaymentIntent.count({
        where: { recipientUserId: payerUserId, ...(status ? { status } : {}) },
      });
    },

    async markCancelled(id): Promise<CelePayIntentRecord> {
      const row = await prisma.celePayPaymentIntent.update({
        where: { id },
        data: { status: "CANCELLED" },
        select: intentSelect,
      });
      return toRecord(row);
    },

    async markSettled(id): Promise<CelePayIntentRecord> {
      const row = await prisma.celePayPaymentIntent.update({
        where: { id },
        data: { status: "SETTLED" },
        select: intentSelect,
      });
      return toRecord(row);
    },
  };
}
