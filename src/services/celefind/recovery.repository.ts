/**
 * SQLite persistence for an owner recovery mark.
 * Rows written here are not physical-card lifecycle changes and store no location.
 */

import { prisma } from "@/lib/prisma";
import type {
  CeleFindRecoveryMarkRecord,
  CeleFindRecoveryRepository,
  CeleFindRecoveryStatus,
  OwnedCardRecord,
} from "@/services/celefind/recovery.service";

function asStatus(value: string): CeleFindRecoveryStatus {
  if (value === "MISSING" || value === "RECOVERED") return value;
  throw new Error("Recovery mark status is invalid.");
}

function toMark(row: {
  id: string;
  ownerUserId: string;
  cardId: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): CeleFindRecoveryMarkRecord {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    cardId: row.cardId,
    status: asStatus(row.status),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createPrismaCeleFindRecoveryRepository(): CeleFindRecoveryRepository {
  return {
    async listOwnedCards(ownerUserId, query): Promise<OwnedCardRecord[]> {
      const rows = await prisma.digitalBusinessCard.findMany({
        where: { userId: ownerUserId, deletedAt: null },
        orderBy: { updatedAt: "desc" },
        skip: query.skip,
        take: query.take,
        select: { id: true, userId: true, displayName: true },
      });
      return rows.map((row) => ({
        id: row.id,
        ownerUserId: row.userId,
        displayName: row.displayName,
      }));
    },

    async countOwnedCards(ownerUserId): Promise<number> {
      return prisma.digitalBusinessCard.count({
        where: { userId: ownerUserId, deletedAt: null },
      });
    },

    async findOwnedCard(ownerUserId, cardId): Promise<OwnedCardRecord | null> {
      const row = await prisma.digitalBusinessCard.findFirst({
        where: { id: cardId, userId: ownerUserId, deletedAt: null },
        select: { id: true, userId: true, displayName: true },
      });
      if (!row) return null;
      return { id: row.id, ownerUserId: row.userId, displayName: row.displayName };
    },

    async findMark(ownerUserId, cardId): Promise<CeleFindRecoveryMarkRecord | null> {
      const row = await prisma.celeFindRecoveryMark.findUnique({
        where: { ownerUserId_cardId: { ownerUserId, cardId } },
      });
      return row ? toMark(row) : null;
    },

    async listMarks(ownerUserId, cardIds): Promise<CeleFindRecoveryMarkRecord[]> {
      if (cardIds.length === 0) return [];
      const rows = await prisma.celeFindRecoveryMark.findMany({
        where: { ownerUserId, cardId: { in: cardIds } },
        orderBy: { updatedAt: "desc" },
      });
      return rows.map(toMark);
    },

    async saveMark(input): Promise<CeleFindRecoveryMarkRecord> {
      const status = asStatus(input.status);
      const createdAt = new Date(input.createdAt);
      const updatedAt = new Date(input.updatedAt);
      const row = input.id
        ? await prisma.celeFindRecoveryMark.update({
            where: { id: input.id },
            data: { status, updatedAt },
          })
        : await prisma.celeFindRecoveryMark.create({
            data: {
              ownerUserId: input.ownerUserId,
              cardId: input.cardId,
              status,
              createdAt,
              updatedAt,
            },
          });
      return toMark(row);
    },
  };
}
