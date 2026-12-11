import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  CELEREWARDS_OPENING_BALANCE_POINTS,
  CELEREWARDS_POINTS_ARE_CASH,
  CELEREWARDS_REDEMPTION_MOVES_GHS,
} from "@/lib/ecosystem/celerewards";
import {
  awardCeleRewardsCredit,
  CELE_REWARDS_BOOKING_COMPLETION_POINTS,
  computePointsBalance,
  listCeleRewardsAdminSummary,
  listCeleRewardsBalance,
  requestCeleRewardsRedemption,
  type CeleRewardsLedgerRecord,
  type CeleRewardsRedemptionRecord,
  type CeleRewardsRepository,
} from "../points.service";

function memoryRepo(): CeleRewardsRepository & {
  entries: CeleRewardsLedgerRecord[];
  redemptions: CeleRewardsRedemptionRecord[];
  accounts: number;
} {
  const programs = new Map<string, { id: string; code: string; name: string; unit: string }>();
  const accounts: Array<{ id: string; userId: string; programId: string }> = [];
  const entries: CeleRewardsLedgerRecord[] = [];
  const redemptions: CeleRewardsRedemptionRecord[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}_${++seq}`;

  return {
    entries,
    redemptions,
    get accounts() {
      return accounts.length;
    },
    async ensureProgram(input) {
      const found = [...programs.values()].find((row) => row.code === input.code);
      if (found) return found;
      const created = { id: nextId("prog"), ...input };
      programs.set(created.id, created);
      return created;
    },
    async listPrograms() {
      return [...programs.values()];
    },
    async ensureAccount(input) {
      const found = accounts.find(
        (row) => row.userId === input.userId && row.programId === input.programId
      );
      if (found) return found;
      const created = { id: nextId("acct"), ...input };
      accounts.push(created);
      return created;
    },
    async listEntries(accountId) {
      return entries.filter((row) => row.accountId === accountId);
    },
    async addEntry(input) {
      const created = { id: nextId("led"), ...input };
      entries.push(created);
      return created;
    },
    async findRedemption(userId, idempotencyKey) {
      return (
        redemptions.find((row) => row.userId === userId && row.idempotencyKey === idempotencyKey) ??
        null
      );
    },
    async addRedemption(input) {
      if (redemptions.some((row) => row.userId === input.userId && row.idempotencyKey === input.idempotencyKey)) {
        const error = new Error("Unique constraint failed");
        Object.assign(error, { code: "P2002" });
        throw error;
      }
      if (input.movesGhs) throw new Error("CeleRewards redemption cannot move GHS.");
      const created = { ...input, id: nextId("red"), movesGhs: false as const };
      redemptions.push(created);
      return created;
    },
  };
}

describe("CeleRewards points", () => {
  it("opens at zero and rejects redemption without a wallet journal or GHS movement", async () => {
    assert.equal(CELEREWARDS_OPENING_BALANCE_POINTS, 0);
    assert.equal(CELEREWARDS_POINTS_ARE_CASH, false);
    assert.equal(CELEREWARDS_REDEMPTION_MOVES_GHS, false);
    assert.equal(computePointsBalance([]), 0);

    const repo = memoryRepo();
    const balance = await listCeleRewardsBalance("user_1", repo);
    assert.equal(balance.balancePoints, 0);
    assert.equal(balance.openingBalancePoints, 0);
    assert.equal(balance.unit, "points");
    assert.equal(balance.currency, null);
    assert.equal(balance.movesGhs, false);
    assert.equal(balance.walletJournalPosted, false);
    assert.equal(balance.pointsAreCash, false);
    assert.equal(repo.entries.length, 0);
    assert.equal(repo.accounts, 1);

    const rejected = await requestCeleRewardsRedemption(
      { userId: "user_1", points: 25, idempotencyKey: "redeem-zero-0001" },
      repo
    );
    assert.equal(rejected.accepted, false);
    assert.equal(rejected.httpStatus, 409);
    assert.equal(rejected.code, "ZERO_BALANCE");
    assert.equal(rejected.status, "REJECTED");
    assert.equal(rejected.persisted, true);
    assert.equal(rejected.balancePoints, 0);
    assert.equal(rejected.movesGhs, false);
    assert.equal(rejected.walletJournalPosted, false);
    assert.equal(repo.entries.length, 0);
    assert.equal(repo.redemptions.length, 1);
    assert.equal(repo.redemptions[0]?.movesGhs, false);

    const replay = await requestCeleRewardsRedemption(
      { userId: "user_1", points: 25, idempotencyKey: "redeem-zero-0001" },
      repo
    );
    assert.equal(replay.idempotentReplay, true);
    assert.equal(replay.accepted, false);
    assert.equal(repo.redemptions.length, 1);
    assert.equal(repo.entries.length, 0);

    const again = await listCeleRewardsBalance("user_1", repo);
    assert.equal(again.balancePoints, 0);
  });

  it("debits points only when a balance already exists and still does not move GHS", async () => {
    const repo = memoryRepo();
    const listed = await listCeleRewardsBalance("user_2", repo);
    await repo.addEntry({
      accountId: listed.accountId,
      programId: "prog_seed",
      userId: "user_2",
      direction: "CREDIT",
      points: 8,
      reason: "TEST_SEED",
    });

    const short = await requestCeleRewardsRedemption(
      { userId: "user_2", points: 20, idempotencyKey: "redeem-short-0001" },
      repo
    );
    assert.equal(short.code, "INSUFFICIENT_POINTS");
    assert.equal(short.movesGhs, false);
    assert.equal(repo.entries.length, 1);

    const recorded = await requestCeleRewardsRedemption(
      { userId: "user_2", points: 3, idempotencyKey: "redeem-ok-00001" },
      repo
    );
    assert.equal(recorded.accepted, true);
    assert.equal(recorded.code, "RECORDED");
    assert.equal(recorded.balancePoints, 5);
    assert.equal(recorded.movesGhs, false);
    assert.equal(recorded.walletJournalPosted, false);
    assert.equal(repo.entries.filter((row) => row.direction === "DEBIT").length, 1);
    assert.equal("ghsMinor" in recorded, false);

    const after = await listCeleRewardsBalance("user_2", repo);
    assert.equal(after.balancePoints, 5);
  });

  it("credits a completed booking once and redeems points without moving GHS", async () => {
    const repo = memoryRepo();
    const reason = "BOOKING_COMPLETED:booking_1";
    const first = await awardCeleRewardsCredit(
      { userId: "user_3", points: CELE_REWARDS_BOOKING_COMPLETION_POINTS, reason },
      repo
    );
    assert.equal(first.awarded, true);
    assert.equal(first.balancePoints, 25);
    assert.equal(first.movesGhs, false);
    assert.equal(first.walletJournalPosted, false);

    const repeat = await awardCeleRewardsCredit(
      { userId: "user_3", points: CELE_REWARDS_BOOKING_COMPLETION_POINTS, reason },
      repo
    );
    assert.equal(repeat.awarded, false);
    assert.equal(repeat.balancePoints, 25);
    assert.equal(repo.entries.length, 1);

    const redeemed = await requestCeleRewardsRedemption(
      { userId: "user_3", points: 10, idempotencyKey: "redeem-booking-01" },
      repo
    );
    assert.equal(redeemed.accepted, true);
    assert.equal(redeemed.balancePoints, 15);
    assert.equal(redeemed.movesGhs, false);
    assert.equal(redeemed.walletJournalPosted, false);
  });

  it("keeps the admin summary off the points ledger and the wallet", async () => {
    const repo = memoryRepo();
    const summary = await listCeleRewardsAdminSummary(repo);
    assert.deepEqual(summary.programs, []);
    assert.equal(summary.pointsAreCash, false);
    assert.equal(summary.walletJournal, "not_used");
    assert.equal(summary.openingBalancePoints, 0);
    assert.equal(summary.redemptionMovesGhs, false);
    assert.equal(repo.entries.length, 0);
    assert.equal(repo.redemptions.length, 0);
    assert.equal(repo.accounts, 0);
  });

  it("does not import the CeleWallet ledger", () => {
    const service = readFileSync(new URL("../points.service.ts", import.meta.url), "utf8");
    const repository = readFileSync(new URL("../points.repository.ts", import.meta.url), "utf8");
    assert.equal(service.includes("@/services/celewallet"), false);
    assert.equal(service.includes("@/lib/celewallet"), false);
    assert.equal(repository.includes("@/services/celewallet"), false);
    assert.equal(repository.includes("cw_journal"), false);
    assert.match(service, /movesGhs: false/);
  });
});
