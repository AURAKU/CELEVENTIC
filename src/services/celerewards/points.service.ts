/**
 * Non-cash CeleRewards points.
 * Opening balance is zero. Redemption never posts to the CeleWallet journal
 * and never moves GHS. This module does not grant an opening balance.
 */

import {
  CELEREWARDS_OPENING_BALANCE_POINTS,
  CELEREWARDS_POINTS_ARE_CASH,
  CELEREWARDS_REDEMPTION_MOVES_GHS,
} from "@/lib/ecosystem/celerewards";

export const CELEREWARDS_DEFAULT_PROGRAM = {
  code: "CELE_LOYALTY",
  name: "CeleRewards loyalty",
  unit: "points",
} as const;

export type PointsDirection = "CREDIT" | "DEBIT";

export type CeleRewardsProgramRecord = {
  id: string;
  code: string;
  name: string;
  unit: string;
};

export type CeleRewardsAccountRecord = {
  id: string;
  userId: string;
  programId: string;
};

export type CeleRewardsLedgerRecord = {
  id: string;
  accountId: string;
  programId: string;
  userId: string;
  direction: PointsDirection;
  points: number;
  reason: string;
};

export type CeleRewardsRedemptionRecord = {
  id: string;
  accountId: string;
  programId: string;
  userId: string;
  pointsRequested: number;
  status: "REJECTED" | "RECORDED";
  rejectionCode: string | null;
  idempotencyKey: string;
  movesGhs: false;
};

export interface CeleRewardsRepository {
  ensureProgram(input: { code: string; name: string; unit: string }): Promise<CeleRewardsProgramRecord>;
  listPrograms(): Promise<CeleRewardsProgramRecord[]>;
  ensureAccount(input: { userId: string; programId: string }): Promise<CeleRewardsAccountRecord>;
  listEntries(accountId: string): Promise<CeleRewardsLedgerRecord[]>;
  addEntry(input: Omit<CeleRewardsLedgerRecord, "id">): Promise<CeleRewardsLedgerRecord>;
  findRedemption(userId: string, idempotencyKey: string): Promise<CeleRewardsRedemptionRecord | null>;
  addRedemption(
    input: Omit<CeleRewardsRedemptionRecord, "id">
  ): Promise<CeleRewardsRedemptionRecord>;
}

export type CeleRewardsBalance = {
  httpStatus: 200;
  balancePoints: number;
  openingBalancePoints: typeof CELEREWARDS_OPENING_BALANCE_POINTS;
  unit: "points";
  movesGhs: false;
  walletJournalPosted: false;
  pointsAreCash: false;
  currency: null;
  accountId: string;
  programCode: string;
};

export type CeleRewardsRedeemResult = {
  httpStatus: 200 | 400 | 409;
  accepted: boolean;
  persisted: boolean;
  idempotentReplay: boolean;
  status: "REJECTED" | "RECORDED" | "INVALID";
  code: "ZERO_BALANCE" | "INSUFFICIENT_POINTS" | "INVALID_POINTS" | "INVALID_IDEMPOTENCY" | "RECORDED";
  balancePoints: number;
  openingBalancePoints: typeof CELEREWARDS_OPENING_BALANCE_POINTS;
  unit: "points";
  movesGhs: false;
  walletJournalPosted: false;
  pointsAreCash: false;
  redemptionId: string | null;
};

export type CeleRewardsAdminSummary = {
  programs: Array<{ id: string; code: string; name: string; unit: string; cash: false }>;
  pointsAreCash: false;
  walletJournal: "not_used";
  openingBalancePoints: typeof CELEREWARDS_OPENING_BALANCE_POINTS;
  redemptionMovesGhs: false;
};

export function computePointsBalance(entries: Array<{ direction: string; points: number }>): number {
  let total = CELEREWARDS_OPENING_BALANCE_POINTS;
  for (const entry of entries) {
    if (!Number.isInteger(entry.points) || entry.points <= 0) {
      throw new Error("Points ledger entry is invalid.");
    }
    if (entry.direction === "CREDIT") total += entry.points;
    else if (entry.direction === "DEBIT") total -= entry.points;
    else throw new Error("Points ledger direction is invalid.");
  }
  return total;
}

function cashFlags(): {
  openingBalancePoints: typeof CELEREWARDS_OPENING_BALANCE_POINTS;
  unit: "points";
  movesGhs: typeof CELEREWARDS_REDEMPTION_MOVES_GHS;
  walletJournalPosted: false;
  pointsAreCash: typeof CELEREWARDS_POINTS_ARE_CASH;
} {
  return {
    openingBalancePoints: CELEREWARDS_OPENING_BALANCE_POINTS,
    unit: "points",
    movesGhs: CELEREWARDS_REDEMPTION_MOVES_GHS,
    walletJournalPosted: false,
    pointsAreCash: CELEREWARDS_POINTS_ARE_CASH,
  };
}

function isUniqueConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

async function accountContext(userId: string, repo: CeleRewardsRepository) {
  const program = await repo.ensureProgram(CELEREWARDS_DEFAULT_PROGRAM);
  const account = await repo.ensureAccount({ userId, programId: program.id });
  const entries = await repo.listEntries(account.id);
  return { program, account, entries, balancePoints: computePointsBalance(entries) };
}

export const CELE_REWARDS_BOOKING_COMPLETION_POINTS = 25;

export async function awardCeleRewardsCredit(
  input: { userId: string; points: number; reason: string },
  repo: CeleRewardsRepository
): Promise<{ awarded: boolean; balancePoints: number; movesGhs: false; walletJournalPosted: false }> {
  if (!input.userId.trim()) throw new Error("A signed-in user is required.");
  if (!Number.isInteger(input.points) || input.points <= 0 || input.points > 1000) {
    throw new Error("Reward points are invalid.");
  }
  const reason = input.reason.trim();
  if (reason.length < 8 || reason.length > 120) throw new Error("Reward reason is invalid.");
  const { program, account, entries, balancePoints } = await accountContext(input.userId, repo);
  if (entries.some((entry) => entry.direction === "CREDIT" && entry.reason === reason)) {
    return { awarded: false, balancePoints, movesGhs: false, walletJournalPosted: false };
  }
  await repo.addEntry({
    accountId: account.id,
    programId: program.id,
    userId: input.userId,
    direction: "CREDIT",
    points: input.points,
    reason,
  });
  return {
    awarded: true,
    balancePoints: balancePoints + input.points,
    movesGhs: false,
    walletJournalPosted: false,
  };
}

export async function listCeleRewardsBalance(
  userId: string,
  repo: CeleRewardsRepository
): Promise<CeleRewardsBalance> {
  if (!userId.trim()) throw new Error("A signed-in user is required.");
  const { program, account, balancePoints } = await accountContext(userId, repo);
  return {
    httpStatus: 200,
    balancePoints,
    currency: null,
    accountId: account.id,
    programCode: program.code,
    ...cashFlags(),
  };
}

function fromRedemption(
  row: CeleRewardsRedemptionRecord,
  balancePoints: number,
  idempotentReplay: boolean
): CeleRewardsRedeemResult {
  const rejected = row.status === "REJECTED";
  return {
    httpStatus: rejected ? 409 : 200,
    accepted: !rejected,
    persisted: !idempotentReplay,
    idempotentReplay,
    status: row.status,
    code: rejected ? (row.rejectionCode === "INSUFFICIENT_POINTS" ? "INSUFFICIENT_POINTS" : "ZERO_BALANCE") : "RECORDED",
    balancePoints,
    redemptionId: row.id,
    ...cashFlags(),
  };
}

export async function requestCeleRewardsRedemption(
  input: { userId: string; points: unknown; idempotencyKey: unknown },
  repo: CeleRewardsRepository
): Promise<CeleRewardsRedeemResult> {
  if (!input.userId.trim()) throw new Error("A signed-in user is required.");
  const idempotencyKey = typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return {
      httpStatus: 400,
      accepted: false,
      persisted: false,
      idempotentReplay: false,
      status: "INVALID",
      code: "INVALID_IDEMPOTENCY",
      balancePoints: CELEREWARDS_OPENING_BALANCE_POINTS,
      redemptionId: null,
      ...cashFlags(),
    };
  }

  const points = input.points;
  if (typeof points !== "number" || !Number.isInteger(points) || points <= 0) {
    return {
      httpStatus: 400,
      accepted: false,
      persisted: false,
      idempotentReplay: false,
      status: "INVALID",
      code: "INVALID_POINTS",
      balancePoints: CELEREWARDS_OPENING_BALANCE_POINTS,
      redemptionId: null,
      ...cashFlags(),
    };
  }

  const existing = await repo.findRedemption(input.userId, idempotencyKey);
  if (existing) {
    const { balancePoints } = await accountContext(input.userId, repo);
    return fromRedemption(existing, balancePoints, true);
  }

  const { program, account, balancePoints } = await accountContext(input.userId, repo);
  if (balancePoints <= 0 || points > balancePoints) {
    const rejectionCode = balancePoints <= 0 ? "ZERO_BALANCE" : "INSUFFICIENT_POINTS";
    try {
      const row = await repo.addRedemption({
        accountId: account.id,
        programId: program.id,
        userId: input.userId,
        pointsRequested: points,
        status: "REJECTED",
        rejectionCode,
        idempotencyKey,
        movesGhs: false,
      });
      return fromRedemption(row, balancePoints, false);
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
      const raced = await repo.findRedemption(input.userId, idempotencyKey);
      if (!raced) throw error;
      return fromRedemption(raced, balancePoints, true);
    }
  }

  await repo.addEntry({
    accountId: account.id,
    programId: program.id,
    userId: input.userId,
    direction: "DEBIT",
    points,
    reason: "REDEMPTION",
  });

  try {
    const row = await repo.addRedemption({
      accountId: account.id,
      programId: program.id,
      userId: input.userId,
      pointsRequested: points,
      status: "RECORDED",
      rejectionCode: null,
      idempotencyKey,
      movesGhs: false,
    });
    return fromRedemption(row, balancePoints - points, false);
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
    const raced = await repo.findRedemption(input.userId, idempotencyKey);
    if (!raced) throw error;
    return fromRedemption(raced, balancePoints - points, true);
  }
}

export async function listCeleRewardsAdminSummary(
  repo: CeleRewardsRepository
): Promise<CeleRewardsAdminSummary> {
  const programs = await repo.listPrograms();
  return {
    programs: programs.map((program) => ({
      id: program.id,
      code: program.code,
      name: program.name,
      unit: program.unit,
      cash: false,
    })),
    pointsAreCash: false,
    walletJournal: "not_used",
    openingBalancePoints: CELEREWARDS_OPENING_BALANCE_POINTS,
    redemptionMovesGhs: false,
  };
}
