import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { PrismaClient } from "@prisma/client";

import {
  acquireUserStreamSlot,
  enqueueOutboxEvent,
  getActiveUserStreamCount,
  isAuthorizedUserChannel,
  markOutboxDeliveryFailure,
  MAX_CONCURRENT_SSE_PER_USER,
  MAX_OUTBOX_DELIVERY_ATTEMPTS,
  readOutboxEventsAfterCursor,
  releaseUserStreamSlot,
  userChannel,
} from "@/services/ecosystem/realtime-bus.service";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "celeventic-phase1-int-"));
const dbFile = path.join(tmpDir, "phase1-test.db");
const dbUrl = `file:${dbFile}`;

let db: PrismaClient;

test.before(async () => {
  const migrationSql = fs.readFileSync(
    path.join(
      process.cwd(),
      "prisma/migrations/20261204180000_ecosystem_phase1_foundations/migration.sql"
    ),
    "utf8"
  );
  // Create minimal parent users table + apply exact Phase 1 SQLite migration DDL
  const bootstrapSql = `CREATE TABLE "users" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL);\n${migrationSql}`;
  execFileSync("sqlite3", [dbFile], { input: bootstrapSql, stdio: ["pipe", "pipe", "pipe"] });
  db = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  await db.$connect();
});

test.after(async () => {
  if (db) await db.$disconnect();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Transactional outbox persists durably, suppresses duplicate idempotency keys, replays by streamSeq cursor, and dead-letters repeated failures", async () => {
  const channel = userChannel("user_phase1_test");
  assert.equal(isAuthorizedUserChannel(channel, "user_phase1_test"), true);
  assert.equal(isAuthorizedUserChannel(channel, "other_user"), false);

  // 1. Enqueue 3 events
  const first = await enqueueOutboxEvent(
    {
      domain: "messaging",
      eventType: "message.created",
      channel,
      recipientUserId: "user_phase1_test",
      idempotencyKey: "msg:1",
      payload: { conversationId: "conv_1", preview: "Encrypted payload ref" },
    },
    { db, publishImmediately: false }
  );
  assert.equal(first.deduplicated, false);

  // Duplicate idempotency key MUST be suppressed
  const dup = await enqueueOutboxEvent(
    {
      domain: "messaging",
      eventType: "message.created",
      channel,
      recipientUserId: "user_phase1_test",
      idempotencyKey: "msg:1",
      payload: { conversationId: "conv_1", preview: "Duplicate attempt" },
    },
    { db, publishImmediately: false }
  );
  assert.equal(dup.deduplicated, true);
  assert.equal(dup.event.streamSeq, first.event.streamSeq);

  const second = await enqueueOutboxEvent(
    {
      domain: "identity",
      eventType: "privacy.updated",
      channel,
      recipientUserId: "user_phase1_test",
      idempotencyKey: "priv:2",
      payload: { messagingPolicy: "CONNECTIONS_ONLY" },
    },
    { db, publishImmediately: false }
  );

  const third = await enqueueOutboxEvent(
    {
      domain: "location",
      eventType: "accessory.lost_mode",
      channel,
      recipientUserId: "user_phase1_test",
      idempotencyKey: "loc:3",
      payload: { accessoryId: "acc_99" },
    },
    { db, publishImmediately: false }
  );

  // 2. Durable reconnect cursor replay after first.event.streamSeq
  const t0 = performance.now();
  const replay = await readOutboxEventsAfterCursor(
    { channel, afterStreamSeq: first.event.streamSeq, limit: 10 },
    db
  );
  const replayMs = performance.now() - t0;
  console.log(`[BENCHMARK] SQLite Outbox Cursor Replay: ${replayMs.toFixed(3)}ms`);

  assert.equal(replay.events.length, 2);
  assert.equal(replay.events[0].streamSeq, second.event.streamSeq);
  assert.equal(replay.events[1].streamSeq, third.event.streamSeq);
  assert.equal(replay.hasMore, false);

  // 3. Bounded pagination with limit=1 sets hasMore=true
  const pageOne = await readOutboxEventsAfterCursor(
    { channel, afterStreamSeq: 0, limit: 1 },
    db
  );
  assert.equal(pageOne.events.length, 1);
  assert.equal(pageOne.hasMore, true);

  // 4. Dead-letter escalation after MAX_OUTBOX_DELIVERY_ATTEMPTS
  let status = "FAILED";
  for (let i = 0; i < MAX_OUTBOX_DELIVERY_ATTEMPTS; i++) {
    const res = await markOutboxDeliveryFailure(third.event.streamSeq, "redis timeout", db);
    status = res.status;
  }
  assert.equal(status, "DEAD_LETTER");

  // Dead-lettered event is excluded from normal client replay
  const afterDlq = await readOutboxEventsAfterCursor(
    { channel, afterStreamSeq: first.event.streamSeq, limit: 10 },
    db
  );
  assert.equal(afterDlq.events.length, 1);
  assert.equal(afterDlq.events[0].streamSeq, second.event.streamSeq);
});

test("Persistence is not delivery — PENDING outbox rows stay undelivered until published", async () => {
  const channel = userChannel("user_persist_vs_deliver");
  const enqueued = await enqueueOutboxEvent(
    {
      domain: "messaging",
      eventType: "message.created",
      channel,
      recipientUserId: "user_persist_vs_deliver",
      idempotencyKey: `persist:${Date.now()}`,
      payload: { conversationId: "conv_persist", preview: "stored only" },
    },
    { db, publishImmediately: false }
  );
  assert.equal(enqueued.deduplicated, false);
  assert.equal(enqueued.event.status, "PENDING");

  // Durable row exists for replay, but must not be treated as real-time delivered
  const row = await db.ecosystemOutboxEvent.findUnique({
    where: { streamSeq: enqueued.event.streamSeq },
  });
  assert.ok(row);
  assert.equal(row!.status, "PENDING");
  assert.notEqual(row!.status, "PUBLISHED");

  // Tenant isolation: other channel cursor must not see this event
  const other = await readOutboxEventsAfterCursor(
    { channel: userChannel("user_other_tenant"), afterStreamSeq: 0, limit: 50 },
    db
  );
  assert.ok(!other.events.some((e) => e.streamSeq === enqueued.event.streamSeq));
});

test("SSE connection limiter enforces per-user concurrent stream cap and cleans up on release", () => {
  const uid = "user_sse_cap_test";
  for (let i = 0; i < MAX_CONCURRENT_SSE_PER_USER; i++) {
    assert.equal(acquireUserStreamSlot(uid).allowed, true);
  }
  assert.equal(acquireUserStreamSlot(uid).allowed, false);
  assert.equal(getActiveUserStreamCount(uid), MAX_CONCURRENT_SSE_PER_USER);

  for (let i = 0; i < MAX_CONCURRENT_SSE_PER_USER; i++) {
    releaseUserStreamSlot(uid);
  }
  assert.equal(getActiveUserStreamCount(uid), 0);
});

test("Global search service source does not query user email or phone substrings (anti-enumeration)", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "src/services/workspace/global-search.service.ts"),
    "utf8"
  );
  assert.ok(!src.includes("email: { contains"), "must not enumerate users by email substring");
  assert.ok(!src.includes("phone: { contains"), "must not enumerate users by phone substring");
  assert.ok(src.includes('status: "ACTIVE"'), "must restrict user search to ACTIVE accounts");
});

test("CeleMe public profile integration enforces privacy gating, custom SVG icon, and fail-closed financial actions", () => {
  const cardViewSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/digital-business-card/digital-card-public-view.tsx"),
    "utf8"
  );
  assert.equal(cardViewSrc.includes('data-celeme-action="message"'), false, "CeleMe must not occupy the bottom action bar");
  assert.equal(cardViewSrc.includes('iconId="celeme-bubble"'), false, "bottom dock must not render a second CeleMe control");

  const socialsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/digital-business-card/socials.ts"),
    "utf8"
  );
  assert.ok(socialsSrc.includes("/api/v2/celeme/profile-action"), "guest CeleMe dock must route through validated profile-action gateway");
  assert.ok(socialsSrc.includes('key: "celeme"'), "CeleMe must be a first-party social channel");

  const actionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/services/ecosystem/public-profile-actions.service.ts"),
    "utf8"
  );
  assert.ok(actionsSrc.includes('messagingPolicy !== "NOBODY"'), "must respect recipient NOBODY privacy policy");
  assert.ok(actionsSrc.includes('isEcosystemFeatureEnabled("liveInternalTransfers")'), "Send Money must remain feature-gated");

  const messagesSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"),
    "utf8"
  );
  assert.ok(messagesSrc.includes("CeleMe"), "customer-facing messaging header must adopt CeleMe brand");
  assert.ok(messagesSrc.includes('iconId="celeme-bubble"'), "CeleMe header must render original custom SVG icon");
  assert.ok(messagesSrc.includes("/api/messages"), "must preserve legacy messaging history and threads");
});
