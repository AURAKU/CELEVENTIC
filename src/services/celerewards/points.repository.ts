/**
 * SQLite persistence for non-cash CeleRewards points.
 * Rows written here are not CeleWallet journal lines.
 */

import { prisma } from "@/lib/prisma";
import type {
  CeleRewardsAccountRecord,
  CeleRewardsLedgerRecord,
  CeleRewardsProgramRecord,
  CeleRewardsRedemptionRecord,
  CeleRewardsRepository,
  PointsDirection,
} from "@/services/celerewards/points.service";

function asDirection(value: string): PointsDirection {
  if (value === "CREDIT" || value === "DEBIT") return value;
  throw new Error("Points ledger direction is invalid.");
}

function asRedemption(row: {
  id: string;
  accountId: string;
  programId: string;
  userId: string;
  pointsRequested: number;
  status: string;
  rejectionCode: string | null;
  idempotencyKey: string | null;
  movesGhs: boolean;
}): CeleRewardsRedemptionRecord {
  if (row.movesGhs) {
    throw new Error("CeleRewards redemption cannot move GHS.");
  }
  if (row.status !== "REJECTED" && row.status !== "RECORDED") {
    throw new Error("CeleRewards redemption status is invalid.");
  }
  return {
    id: row.id,
    accountId: row.accountId,
    programId: row.programId,
    userId: row.userId,
    pointsRequested: row.pointsRequested,
    status: row.status,
    rejectionCode: row.rejectionCode,
    idempotencyKey: row.idempotencyKey ?? "",
    movesGhs: false,
  };
}

export function createPrismaCeleRewardsRepository(): CeleRewardsRepository {
  return {
    async ensureProgram(input): Promise<CeleRewardsProgramRecord> {
      const existing = await prisma.celeRewardsProgram.findUnique({ where: { code: input.code } });
      const row =
        existing ??
        (await prisma.celeRewardsProgram.create({
          data: { code: input.code, name: input.name, unit: input.unit, active: true },
        }));
      return { id: row.id, code: row.code, name: row.name, unit: row.unit };
    },

    async listPrograms(): Promise<CeleRewardsProgramRecord[]> {
      const rows = await prisma.celeRewardsProgram.findMany({ orderBy: { code: "asc" } });
      return rows.map((row) => ({ id: row.id, code: row.code, name: row.name, unit: row.unit }));
    },

    async ensureAccount(input): Promise<CeleRewardsAccountRecord> {
      const existing = await prisma.celeRewardsAccount.findUnique({
        where: { userId_programId: { userId: input.userId, programId: input.programId } },
      });
      const row =
        existing ??
        (await prisma.celeRewardsAccount.create({
          data: { userId: input.userId, programId: input.programId },
        }));
      return { id: row.id, userId: row.userId, programId: row.programId };
    },

    async listEntries(accountId): Promise<CeleRewardsLedgerRecord[]> {
      const rows = await prisma.celeRewardsLedgerEntry.findMany({
        where: { accountId },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((row) => ({
        id: row.id,
        accountId: row.accountId,
        programId: row.programId,
        userId: row.userId,
        direction: asDirection(row.direction),
        points: row.points,
        reason: row.reason,
      }));
    },

    async addEntry(input): Promise<CeleRewardsLedgerRecord> {
      const row = await prisma.celeRewardsLedgerEntry.create({
        data: {
          accountId: input.accountId,
          programId: input.programId,
          userId: input.userId,
          direction: input.direction,
          points: input.points,
          reason: input.reason,
        },
      });
      return {
        id: row.id,
        accountId: row.accountId,
        programId: row.programId,
        userId: row.userId,
        direction: asDirection(row.direction),
        points: row.points,
        reason: row.reason,
      };
    },

    async findRedemption(userId, idempotencyKey): Promise<CeleRewardsRedemptionRecord | null> {
      const row = await prisma.celeRewardsRedemptionRequest.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
      });
      return row ? asRedemption(row) : null;
    },

    async addRedemption(input): Promise<CeleRewardsRedemptionRecord> {
      const row = await prisma.celeRewardsRedemptionRequest.create({
        data: {
          accountId: input.accountId,
          programId: input.programId,
          userId: input.userId,
          pointsRequested: input.pointsRequested,
          status: input.status,
          rejectionCode: input.rejectionCode,
          idempotencyKey: input.idempotencyKey,
          movesGhs: false,
        },
      });
      return asRedemption(row);
    },
  };
}
