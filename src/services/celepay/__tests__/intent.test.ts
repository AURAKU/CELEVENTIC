import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CELEPAY_COPY } from "@/lib/fintech/celepay-wallet";
import {
  CELEPAY_INTENT_CURRENCY,
  CELEPAY_INTENT_PAGE_SIZE,
  CELEPAY_INTENT_DEFAULT_TTL_MS,
  CELEPAY_INTENT_NAMESPACES,
  CELEPAY_INTENT_STORED_FIELDS,
  cancelCelePayIntent,
  createCelePayIntent,
  intentActorId,
  listCelePayIntents,
  type CelePayIntentRecord,
  type CelePayIntentRepository,
} from "../intent.service";

const STORED_KEYS = [...CELEPAY_INTENT_STORED_FIELDS].sort();
const FORBIDDEN_STORED = ["journalId", "journalEntryId", "providerReference", "provider", "settled"];

function clock(stamps: string[]) {
  let index = 0;
  return () => new Date(stamps[Math.min(index++, stamps.length - 1)]!);
}

function memoryRepo(seed: CelePayIntentRecord[] = []): CelePayIntentRepository & {
  rows: CelePayIntentRecord[];
  inserts: number;
  cancels: number;
  ledgerPosts: number;
} {
  const rows = seed.map((row) => ({ ...row }));
  let inserts = 0;
  let cancels = 0;
  return {
    rows,
    get inserts() {
      return inserts;
    },
    get cancels() {
      return cancels;
    },
    ledgerPosts: 0,
    async insert(record) {
      inserts += 1;
      if (record.status !== "DRAFT") throw new Error("A new payment intent must be a draft.");
      const stored = { ...record, status: "DRAFT" as const };
      rows.push(stored);
      return { ...stored };
    },
    async countByOwner(ownerUserId, status) {
      return rows.filter((row) => row.ownerUserId === ownerUserId && (status == null || row.status === status)).length;
    },
    async listByOwner(ownerUserId, query) {
      return rows
        .filter((row) => row.ownerUserId === ownerUserId && (query.status == null || row.status === query.status))
        .slice()
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
        .slice(query.skip, query.skip + query.take)
        .map((row) => ({ ...row }));
    },
    async findOwned(ownerUserId, id) {
      const found = rows.find((row) => row.ownerUserId === ownerUserId && row.id === id);
      return found ? { ...found } : null;
    },
    async findPayable(payerUserId, id) {
      const found = rows.find((row) => row.recipientUserId === payerUserId && row.id === id);
      return found ? { ...found } : null;
    },
    async listPayable(payerUserId, query) {
      return rows
        .filter((row) => row.recipientUserId === payerUserId && (query.status == null || row.status === query.status))
        .slice(query.skip, query.skip + query.take)
        .map((row) => ({ ...row }));
    },
    async countPayable(payerUserId, status) {
      return rows.filter((row) => row.recipientUserId === payerUserId && (status == null || row.status === status)).length;
    },
    async markSettled(id) {
      const found = rows.find((row) => row.id === id);
      if (!found) throw new Error("Missing draft.");
      found.status = "SETTLED";
      return { ...found };
    },
    async markCancelled(id) {
      cancels += 1;
      const found = rows.find((row) => row.id === id);
      if (!found) throw new Error("Missing draft.");
      found.status = "CANCELLED";
      return { ...found };
    },
  };
}

function modelBlock(schema: string, name: string): string {
  const start = schema.indexOf(`model ${name} {`);
  assert.ok(start >= 0, name);
  const end = schema.indexOf("\n}", start);
  assert.ok(end > start, name);
  return schema.slice(start, end);
}

describe("CelePay payment-intent drafts", () => {
  const now = clock(["2026-12-10T12:00:00.000Z", "2026-12-10T12:05:00.000Z"]);

  it("stores a draft and does not post a journal", async () => {
    const repo = memoryRepo();
    const created = await createCelePayIntent(
      {
        ownerUserId: " owner_1 ",
        recipientUserId: " recipient_1 ",
        amountMinor: null,
        namespace: "personal_receive",
        status: "SETTLED",
        settled: true,
        journalId: "jrn_1",
        providerReference: "momo_1",
      } as {
        ownerUserId: string;
        recipientUserId: string;
        amountMinor: null;
        namespace: "personal_receive";
      },
      repo,
      now,
      () => "intent_1"
    );

    assert.equal(created.httpStatus, 201);
    assert.equal(created.persisted, true);
    assert.equal(created.code, "DRAFT");
    assert.equal(created.journalWritten, false);
    assert.equal(created.moneyMoved, false);
    assert.equal(created.providerCalled, false);
    assert.equal(repo.ledgerPosts, 0);
    assert.equal(repo.inserts, 1);
    assert.ok(created.intent);
    assert.equal(created.intent.status, "DRAFT");
    assert.equal(created.intent.ownerUserId, "owner_1");
    assert.equal(created.intent.recipientUserId, "recipient_1");
    assert.equal(created.intent.amountMinor, null);
    assert.equal(created.intent.currency, CELEPAY_INTENT_CURRENCY);
    assert.equal(created.intent.namespace, "personal_receive");
    assert.equal(created.intent.expiresAt, "2026-12-11T12:00:00.000Z");
    assert.equal(created.intent.createdAt, "2026-12-10T12:00:00.000Z");
    assert.equal(
      new Date(created.intent.expiresAt).getTime() - new Date(created.intent.createdAt).getTime(),
      CELEPAY_INTENT_DEFAULT_TTL_MS
    );
    assert.deepEqual(Object.keys(created.intent).sort(), STORED_KEYS);
    for (const key of FORBIDDEN_STORED) {
      assert.equal(key in created.intent, false, key);
      assert.equal(key in repo.rows[0]!, false, key);
    }
    assert.equal(repo.rows.length, 1);
  });

  it("accepts every scan namespace and a positive minor amount", async () => {
    const repo = memoryRepo();
    let sequence = 0;
    for (const namespace of CELEPAY_INTENT_NAMESPACES) {
      const created = await createCelePayIntent(
        {
          ownerUserId: "owner_1",
          recipientUserId: `recipient_${namespace}`,
          amountMinor: 2500,
          currency: "ghs",
          namespace,
          expiresAt: "2026-12-10T18:00:00.000Z",
        },
        repo,
        now,
        () => `intent_${++sequence}`
      );
      assert.equal(created.httpStatus, 201, namespace);
      assert.equal(created.journalWritten, false, namespace);
      assert.equal(created.intent && created.intent.namespace, namespace);
      assert.equal(created.intent && created.intent.amountMinor, 2500);
      assert.equal(created.intent && created.intent.currency, "GHS");
      assert.equal(created.intent && created.intent.status, "DRAFT");
    }
    assert.equal(repo.rows.length, CELEPAY_INTENT_NAMESPACES.length);
    assert.equal(repo.ledgerPosts, 0);
  });

  it("rejects an unknown namespace, a non-positive amount, and a self recipient before writing", async () => {
    const repo = memoryRepo();
    const unknown = await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 100,
        namespace: "merchant_receive",
      },
      repo,
      now
    );
    assert.equal(unknown.httpStatus, 400);
    assert.equal(unknown.code, "UNKNOWN_NAMESPACE");
    assert.equal(unknown.persisted, false);
    assert.equal(unknown.journalWritten, false);
    assert.equal(unknown.intent, null);

    const eventName = await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 100,
        namespace: "event_contribution",
      },
      repo,
      now
    );
    assert.equal(eventName.code, "UNKNOWN_NAMESPACE");

    for (const amountMinor of [0, -5, 1.5, Number.NaN, "10"]) {
      const rejected = await createCelePayIntent(
        {
          ownerUserId: "owner_1",
          recipientUserId: "recipient_1",
          amountMinor,
          namespace: "invoice",
        },
        repo,
        now
      );
      assert.equal(rejected.httpStatus, 400, String(amountMinor));
      assert.equal(rejected.code, "INVALID_AMOUNT", String(amountMinor));
      assert.equal(rejected.journalWritten, false, String(amountMinor));
      assert.equal(rejected.moneyMoved, false, String(amountMinor));
    }

    const self = await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: " owner_1 ",
        amountMinor: 100,
        namespace: "payment_request",
      },
      repo,
      now
    );
    assert.equal(self.httpStatus, 400);
    assert.equal(self.code, "SELF_RECIPIENT");
    assert.equal(self.persisted, false);
    assert.equal(self.journalWritten, false);

    const currency = await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 100,
        currency: "USD",
        namespace: "fixed_amount",
      },
      repo,
      now
    );
    assert.equal(currency.code, "INVALID_CURRENCY");

    const expired = await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 100,
        namespace: "dynamic_pay",
        expiresAt: "2026-12-10T11:00:00.000Z",
      },
      repo,
      now
    );
    assert.equal(expired.code, "INVALID_EXPIRY");
    assert.equal(repo.inserts, 0);
    assert.equal(repo.rows.length, 0);
    assert.equal(repo.ledgerPosts, 0);
  });

  it("lists only the caller's intents", async () => {
    const repo = memoryRepo();
    await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 100,
        namespace: "group_contribution",
      },
      repo,
      now,
      () => "intent_owner"
    );
    await createCelePayIntent(
      {
        ownerUserId: "owner_2",
        recipientUserId: "recipient_9",
        amountMinor: 300,
        namespace: "event_payment",
      },
      repo,
      now,
      () => "intent_other"
    );

    const mine = await listCelePayIntents("owner_1", repo);
    assert.equal(mine.httpStatus, 200);
    assert.equal(mine.journalWritten, false);
    assert.equal(mine.moneyMoved, false);
    assert.equal(mine.providerCalled, false);
    assert.deepEqual(
      mine.intents.map((intent) => intent.id),
      ["intent_owner"]
    );
    assert.equal(mine.intents[0]?.status, "DRAFT");

    const leaky: CelePayIntentRepository = {
      async insert(record) {
        return record;
      },
      async countByOwner() {
        return repo.rows.length;
      },
      async listByOwner(_ownerUserId, query) {
        return repo.rows.slice(query.skip, query.skip + query.take).map((row) => ({ ...row }));
      },
      async findOwned() {
        return null;
      },
      async findPayable() {
        return null;
      },
      async listPayable() {
        return [];
      },
      async countPayable() {
        return 0;
      },
      async markSettled(id) {
        throw new Error(`unexpected settle ${id}`);
      },
      async markCancelled(id) {
        throw new Error(`cancel ${id} should not run`);
      },
    };
    const filtered = await listCelePayIntents("owner_2", leaky);
    assert.deepEqual(
      filtered.intents.map((intent) => intent.id),
      ["intent_other"]
    );
    assert.equal(filtered.journalWritten, false);
  });

  it("cancels the caller's draft once, repeats without a journal, and leaves another owner's draft alone", async () => {
    const repo = memoryRepo();
    await createCelePayIntent(
      {
        ownerUserId: "owner_1",
        recipientUserId: "recipient_1",
        amountMinor: 500,
        namespace: "merchant_static",
      },
      repo,
      now,
      () => "intent_1"
    );
    await createCelePayIntent(
      {
        ownerUserId: "owner_2",
        recipientUserId: "recipient_1",
        amountMinor: 800,
        namespace: "invoice",
      },
      repo,
      now,
      () => "intent_2"
    );

    const cancelled = await cancelCelePayIntent({ ownerUserId: "owner_1", intentId: "intent_1" }, repo);
    assert.equal(cancelled.httpStatus, 200);
    assert.equal(cancelled.persisted, true);
    assert.equal(cancelled.idempotentReplay, false);
    assert.equal(cancelled.code, "CANCELLED");
    assert.equal(cancelled.journalWritten, false);
    assert.equal(cancelled.moneyMoved, false);
    assert.equal(cancelled.providerCalled, false);
    assert.equal(cancelled.intent && cancelled.intent.status, "CANCELLED");
    assert.deepEqual(Object.keys(cancelled.intent ?? {}).sort(), STORED_KEYS);
    assert.equal(repo.cancels, 1);
    assert.equal(repo.ledgerPosts, 0);

    const again = await cancelCelePayIntent({ ownerUserId: "owner_1", intentId: "intent_1" }, repo);
    assert.equal(again.httpStatus, 200);
    assert.equal(again.persisted, false);
    assert.equal(again.idempotentReplay, true);
    assert.equal(again.code, "CANCELLED");
    assert.equal(again.journalWritten, false);
    assert.equal(again.moneyMoved, false);
    assert.equal(repo.cancels, 1);
    assert.equal(repo.rows.filter((row) => row.status === "CANCELLED").length, 1);

    const stranger = await cancelCelePayIntent({ ownerUserId: "owner_1", intentId: "intent_2" }, repo);
    assert.equal(stranger.httpStatus, 404);
    assert.equal(stranger.code, "NOT_OWNED");
    assert.equal(stranger.persisted, false);
    assert.equal(stranger.journalWritten, false);
    assert.equal(repo.cancels, 1);
    assert.equal(repo.rows.find((row) => row.id === "intent_2")?.status, "DRAFT");

    const listed = await listCelePayIntents("owner_1", repo);
    assert.equal(listed.intents.length, 1);
    assert.equal(listed.intents[0]?.status, "CANCELLED");
    assert.equal(listed.journalWritten, false);
    assert.equal(repo.ledgerPosts, 0);
  });

  it("returns one page of drafts and clamps a page past the end", async () => {
    const repo = memoryRepo();
    const total = CELEPAY_INTENT_PAGE_SIZE + 1;
    for (let index = 0; index < total; index += 1) {
      await createCelePayIntent(
        {
          ownerUserId: "owner_1",
          recipientUserId: "recipient_1",
          amountMinor: 100 + index,
          namespace: "invoice",
        },
        repo,
        () => new Date(Date.UTC(2026, 0, 1, 0, index)),
        () => `intent_${String(index).padStart(2, "0")}`
      );
    }

    const first = await listCelePayIntents("owner_1", repo, { page: 1, status: "DRAFT" });
    assert.equal(first.total, total);
    assert.equal(first.pages, 2);
    assert.equal(first.page, 1);
    assert.equal(first.limit, CELEPAY_INTENT_PAGE_SIZE);
    assert.equal(first.intents.length, CELEPAY_INTENT_PAGE_SIZE);
    assert.equal(first.intents[0]?.id, `intent_${String(total - 1).padStart(2, "0")}`);
    assert.equal(first.journalWritten, false);
    assert.equal(first.moneyMoved, false);
    assert.equal(first.providerCalled, false);

    const last = await listCelePayIntents("owner_1", repo, { page: "99", status: "DRAFT" });
    assert.equal(last.page, 2);
    assert.equal(last.intents.length, 1);
    assert.equal(last.intents[0]?.id, "intent_00");

    const empty = await listCelePayIntents("owner_2", repo, { page: 4, status: "DRAFT" });
    assert.equal(empty.total, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.intents.length, 0);
  });

  it("refuses an anonymous caller", async () => {
    const repo = memoryRepo();
    assert.equal(intentActorId(null), null);
    assert.equal(intentActorId("  "), null);
    assert.equal(intentActorId("owner_1"), "owner_1");
    await assert.rejects(
      () =>
        createCelePayIntent(
          { ownerUserId: " ", recipientUserId: "recipient_1", amountMinor: 100, namespace: "invoice" },
          repo,
          now
        ),
      /signed-in owner/
    );
    await assert.rejects(() => listCelePayIntents("", repo), /signed-in owner/);
    await assert.rejects(
      () => cancelCelePayIntent({ ownerUserId: "", intentId: "intent_1" }, repo),
      /signed-in owner/
    );
    assert.equal(repo.inserts, 0);
    assert.equal(repo.cancels, 0);
    assert.equal(repo.ledgerPosts, 0);
  });

  it("keeps the draft table, the dashboard, and the transfer preview gate apart", () => {
    assert.match(CELEPAY_COPY.draftsNoMoney.en, /Drafts/);
    assert.match(CELEPAY_COPY.draftCancelFailed.en, /Couldn.t cancel this draft/);
    assert.equal(/No money has moved|turns them on|double-entry|ledger/i.test(CELEPAY_COPY.dashboardIntro.en), false);
    assert.equal(/No money has moved|turns them on/i.test(CELEPAY_COPY.draftsNoMoney.en), false);

    const service = readFileSync(new URL("../intent.service.ts", import.meta.url), "utf8");
    const repository = readFileSync(new URL("../intent.repository.ts", import.meta.url), "utf8");
    const page = readFileSync(new URL("../../../app/dashboard/celepay/page.tsx", import.meta.url), "utf8");
    const panel = readFileSync(
      new URL("../../../components/celepay/celepay-drafts-panel.tsx", import.meta.url),
      "utf8"
    );
    const collection = readFileSync(
      new URL("../../../app/api/v2/celepay/intents/route.ts", import.meta.url),
      "utf8"
    );
    const cancel = readFileSync(
      new URL("../../../app/api/v2/celepay/intents/[id]/cancel/route.ts", import.meta.url),
      "utf8"
    );
    const preview = readFileSync(
      new URL("../../../app/api/v2/celewallet/transfer/preview/route.ts", import.meta.url),
      "utf8"
    );
    const migration = readFileSync(
      new URL("../../../../prisma/migrations/20261210210000_celepay_payment_intents/migration.sql", import.meta.url),
      "utf8"
    );
    const schema = modelBlock(
      readFileSync(new URL("../../../../prisma/schema.prisma", import.meta.url), "utf8"),
      "CelePayPaymentIntent"
    );

    for (const source of [service, repository, page, panel, collection, cancel]) {
      assert.equal(source.includes("executeInternalWalletTransfer"), false);
      assert.equal(source.includes("runDocumentedSandboxInternalTransferPreview"), false);
      assert.equal(source.includes("postJournalEntry"), false);
      assert.equal(source.includes("transfer/preview"), false);
      assert.equal(source.includes("@/services/celewallet"), false);
      assert.equal(source.includes("CELEWALLET_DATABASE_URL"), false);
    }
    assert.equal(service.includes("@/lib/prisma"), false);
    assert.match(repository, /status: "DRAFT"/);
    assert.match(repository, /status: "CANCELLED"/);
    assert.match(repository, /where: \{ ownerUserId, \.\.\.\(query\.status \? \{ status: query\.status \} : \{\}\) \}/);
    assert.match(repository, /take: query\.take/);
    assert.match(repository, /where: \{ ownerUserId, \.\.\.\(status \? \{ status \} : \{\}\) \}/);
    assert.match(repository, /where: \{ id, ownerUserId \}/);
    assert.match(page, /CeleWalletClient/);
    assert.match(page, /draftsNoMoney/);
    assert.match(page, /draftsEmpty/);
    assert.match(page, /status === "DRAFT"/);
    assert.match(page, /min-h-\[44px\]/);
    assert.match(panel, /min-h-\[44px\]/);
    assert.match(panel, /min-w-\[44px\]/);
    assert.match(panel, /\/api\/v2\/celepay\/intents\//);
    assert.match(preview, /sandboxWallet/);
    assert.match(preview, /sandboxInternalTransfers/);
    assert.match(preview, /environment: "SANDBOX"/);

    for (const source of [migration, schema]) {
      assert.match(source, /ownerUserId/);
      assert.match(source, /recipientUserId/);
      assert.match(source, /amountMinor/);
      assert.match(source, /GHS/);
      assert.match(source, /expiresAt/);
      assert.match(source, /createdAt/);
      assert.match(source, /DRAFT/);
      assert.match(source, /CANCELLED/);
      for (const namespace of CELEPAY_INTENT_NAMESPACES) {
        assert.match(source, new RegExp(namespace));
      }
      for (const key of FORBIDDEN_STORED) {
        assert.equal(source.includes(key), false, key);
      }
    }
    assert.match(migration, /"amountMinor" IS NULL OR "amountMinor" > 0/);
    assert.match(migration, /"ownerUserId" <> "recipientUserId"/);
  });
});
