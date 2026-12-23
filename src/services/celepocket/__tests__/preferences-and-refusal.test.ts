import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { ECOSYSTEM_FEATURE_DEFINITIONS } from "@/lib/ecosystem/feature-flags";
import {
  autonomyPublicBody,
  CELEPOCKET_PREFERENCE_DEFAULTS,
  EXTERNAL_TOOL_REFUSAL_REASON,
  FORBIDDEN_PREFERENCE_KEYS,
  parsePreferenceReplace,
  PREFERENCE_PUT_DOES_NOT_ENABLE,
} from "@/lib/celepocket/autonomy-contract";
import {
  readCelePocketPreferences,
  readCelePocketRefusalState,
  refuseCelePocketExternalTool,
  replaceCelePocketPreferences,
} from "@/services/celepocket/preferences";

const MIGRATION = path.join(
  process.cwd(),
  "prisma/migrations/20261210213000_celepocket_preferences_autonomy/migration.sql"
);
const PREVIEW_ENV = "NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW";

async function withDb<T>(run: (db: PrismaClient) => Promise<T>): Promise<T> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "celepocket-pref-"));
  const dbPath = path.join(dir, "pref.db");
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec(fs.readFileSync(MIGRATION, "utf8"));
  sqlite.close();
  const db = new PrismaClient({ datasources: { db: { url: `file:${dbPath}` } } });
  try {
    return await run(db);
  } finally {
    await db.$disconnect();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function openMigrationDb(): { dir: string; sqlite: DatabaseSync } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "celepocket-sql-"));
  const sqlite = new DatabaseSync(path.join(dir, "pref.db"));
  sqlite.exec(fs.readFileSync(MIGRATION, "utf8"));
  return { dir, sqlite };
}

describe("CelePocket preference replacement", () => {
  it("reads defaults without creating a row and without an event id", async () => {
    await withDb(async (db) => {
      const view = await readCelePocketPreferences("user-a", db);
      assert.equal(view.stored, false);
      assert.equal(view.id, null);
      assert.equal(view.displayName, "CelePocket");
      assert.equal(view.primaryRole, "assistant");
      assert.equal(view.communicationStyle, "");
      assert.equal(view.autonomy, "ask_before_action");
      assert.equal(view.memoryEnabled, true);
      assert.equal(view.notificationsEnabled, false);
      assert.equal(await db.celePocketPreference.count(), 0);
      assert.equal("eventId" in view, false);
    });
  });

  it("stores one row per user and replaces every field", async () => {
    await withDb(async (db) => {
      const first = await replaceCelePocketPreferences(
        "user-a",
        {
          displayName: "  Ada  ",
          primaryRole: "executive_assistant",
          communicationStyle: "  short and formal  ",
          autonomy: "suggest_only",
          memoryEnabled: false,
          notificationsEnabled: true,
          eventId: "evt-should-be-ignored",
        },
        db
      );
      assert.equal(first.ok, true);
      if (!first.ok) return;
      assert.equal(first.data.displayName, "Ada");
      assert.equal(first.data.primaryRole, "executive_assistant");
      assert.equal(first.data.communicationStyle, "short and formal");
      assert.equal(first.data.autonomy, "suggest_only");
      assert.equal(first.data.memoryEnabled, false);
      assert.equal(first.data.notificationsEnabled, true);
      assert.equal(first.data.stored, true);
      assert.deepEqual(first.enabledByThisRequest, PREFERENCE_PUT_DOES_NOT_ENABLE);

      const atLimit = await replaceCelePocketPreferences(
        "user-a",
        { displayName: "A".repeat(40), communicationStyle: "B".repeat(80), primaryRole: "agent" },
        db
      );
      assert.equal(atLimit.ok, true);
      if (!atLimit.ok) return;
      assert.equal(atLimit.data.displayName.length, 40);
      assert.equal(atLimit.data.communicationStyle.length, 80);
      assert.equal(atLimit.data.id, first.data.id);

      const replaced = await replaceCelePocketPreferences("user-a", { displayName: "Pocket" }, db);
      assert.equal(replaced.ok, true);
      if (!replaced.ok) return;
      assert.equal(replaced.data.id, first.data.id);
      assert.equal(replaced.data.displayName, "Pocket");
      assert.equal(replaced.data.primaryRole, CELEPOCKET_PREFERENCE_DEFAULTS.primaryRole);
      assert.equal(replaced.data.communicationStyle, "");
      assert.equal(replaced.data.autonomy, "ask_before_action");
      assert.equal(replaced.data.memoryEnabled, true);
      assert.equal(replaced.data.notificationsEnabled, false);
      assert.equal(await db.celePocketPreference.count({ where: { userId: "user-a" } }), 1);

      const other = await replaceCelePocketPreferences(
        "user-b",
        { displayName: "Bea", primaryRole: "researcher" },
        db
      );
      assert.equal(other.ok, true);
      const storedA = await readCelePocketPreferences("user-a", db);
      const storedB = await readCelePocketPreferences("user-b", db);
      assert.equal(storedA.displayName, "Pocket");
      assert.equal(storedB.displayName, "Bea");
      assert.equal(storedB.primaryRole, "researcher");
      assert.equal(await db.celePocketPreference.count(), 2);
    });
  });

  it("rejects an invalid replacement and leaves the stored row unchanged", async () => {
    await withDb(async (db) => {
      const saved = await replaceCelePocketPreferences(
        "user-a",
        { displayName: "Ada", primaryRole: "planner", notificationsEnabled: true },
        db
      );
      assert.equal(saved.ok, true);
      const cases = [
        { displayName: "x".repeat(41) },
        { displayName: "   " },
        { primaryRole: "ceo" },
        { communicationStyle: "y".repeat(81) },
        { autonomy: "auto_spend" },
        { memoryEnabled: "true" },
        { notificationsEnabled: 1 },
        [],
      ];
      for (const body of cases) {
        const rejected = await replaceCelePocketPreferences("user-a", body, db);
        assert.equal(rejected.ok, false, JSON.stringify(body));
      }
      const stored = await readCelePocketPreferences("user-a", db);
      assert.equal(stored.displayName, "Ada");
      assert.equal(stored.primaryRole, "planner");
      assert.equal(stored.notificationsEnabled, true);
      assert.equal(await db.celePocketPreference.count(), 1);
    });
  });

  it("does not store a voice id, spending limit, token, or preview flag", async () => {
    const before = process.env[PREVIEW_ENV];
    process.env[PREVIEW_ENV] = "false";
    try {
      await withDb(async (db) => {
        const result = await replaceCelePocketPreferences(
          "user-a",
          {
            displayName: "Ada",
            celeaiPreview: true,
            voiceId: "alloy",
            voiceModel: "live-voice",
            spendingLimit: 500,
            spendLimit: 20,
            connectedAccountToken: "token-secret",
            accessToken: "access-secret",
            refreshToken: "refresh-secret",
            externalTool: true,
            eventId: "evt_1",
          },
          db
        );
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.equal(result.enabledByThisRequest.celeaiPreview, false);
        assert.equal(result.enabledByThisRequest.voiceModel, false);
        assert.equal(result.enabledByThisRequest.externalTool, false);
        assert.equal(process.env[PREVIEW_ENV], "false");
        assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.defaultEnabled, false);

        const columns = await db.$queryRawUnsafe<Array<{ name: string }>>(
          "PRAGMA table_info('celepocket_preferences')"
        );
        const names = columns.map((column) => column.name);
        for (const key of [
          ...FORBIDDEN_PREFERENCE_KEYS,
          "voiceId",
          "spendingLimit",
          "connectedAccountToken",
        ]) {
          assert.equal(names.includes(key), false, key);
        }
        const row = await db.celePocketPreference.findUniqueOrThrow({ where: { userId: "user-a" } });
        assert.equal(row.displayName, "Ada");
        assert.equal(JSON.stringify(row).includes("token-secret"), false);
        assert.equal(JSON.stringify(row).includes("alloy"), false);
      });
    } finally {
      if (before === undefined) delete process.env[PREVIEW_ENV];
      else process.env[PREVIEW_ENV] = before;
    }
  });
});

describe("CelePocket external tool refusal", () => {
  it("returns refused and executed false, and appends a local refusal row", async () => {
    await withDb(async (db) => {
      const attempt = await refuseCelePocketExternalTool(
        "user-a",
        {
          toolName: "  calendar.google.insert  ",
          eventId: "evt_9",
          status: "completed",
          executed: true,
          success: true,
          outcome: "success",
        },
        db
      );
      assert.equal(attempt.ok, true);
      if (!attempt.ok) return;
      assert.equal(attempt.body.status, "refused");
      assert.equal(attempt.body.executed, false);
      assert.equal(attempt.body.reason, EXTERNAL_TOOL_REFUSAL_REASON);
      assert.equal(attempt.body.toolName, "calendar.google.insert");
      assert.equal(attempt.body.logged, true);
      assert.equal("success" in attempt.body, false);
      assert.equal("completed" in attempt.body, false);
      assert.equal("eventId" in attempt.body, false);
      const serialized = JSON.stringify(attempt.body);
      assert.equal(serialized.includes('"success":true'), false);
      assert.equal(serialized.includes('"status":"completed"'), false);
      assert.equal(serialized.includes('"executed":true'), false);

      const again = await refuseCelePocketExternalTool("user-a", { toolName: "mail.send" }, db);
      assert.equal(again.ok, true);
      const rows = await db.celePocketAutonomyRefusal.findMany({
        where: { userId: "user-a" },
        orderBy: { createdAt: "asc" },
      });
      assert.equal(rows.length, 2);
      assert.deepEqual(
        rows.map((row) => row.outcome),
        ["refused", "refused"]
      );
      assert.equal(rows[0]?.toolName, "calendar.google.insert");
      assert.ok(rows[0]?.createdAt instanceof Date);
      assert.equal(rows[1]?.toolName, "mail.send");

      await refuseCelePocketExternalTool("user-b", { toolName: "files.upload" }, db);
      const stateA = await readCelePocketRefusalState("user-a", db);
      const stateB = await readCelePocketRefusalState("user-b", db);
      assert.equal(stateA.status, "refused");
      assert.equal(stateA.executed, false);
      assert.equal(stateA.reason, EXTERNAL_TOOL_REFUSAL_REASON);
      assert.equal(stateA.toolName, "mail.send");
      assert.equal(stateB.toolName, "files.upload");
      assert.equal(stateB.executed, false);
    });
  });

  it("refuses an invalid tool name without a log row and without a success claim", async () => {
    await withDb(async (db) => {
      for (const body of [{}, { toolName: "   " }, { toolName: "z".repeat(81) }, { toolName: 4 }]) {
        const attempt = await refuseCelePocketExternalTool("user-a", body, db);
        assert.equal(attempt.ok, false);
        if (attempt.ok) return;
        assert.equal(attempt.body.status, "refused");
        assert.equal(attempt.body.executed, false);
        assert.equal(attempt.body.logged, false);
        assert.equal("success" in attempt.body, false);
      }
      assert.equal(await db.celePocketAutonomyRefusal.count(), 0);
      const standing = await readCelePocketRefusalState("user-a", db);
      assert.equal(standing.status, "refused");
      assert.equal(standing.executed, false);
      assert.equal(standing.toolName, null);
    });
  });

  it("keeps the public payload refused even if a caller asks for completion", () => {
    const body = autonomyPublicBody({ toolName: "calendar.google.insert", logged: true });
    assert.equal(body.status, "refused");
    assert.equal(body.executed, false);
    assert.equal(body.reason, "External tools stay unverified.");
    assert.equal(Object.hasOwn(body, "success"), false);
    assert.equal(Object.hasOwn(body, "completed"), false);
    const parsed = parsePreferenceReplace({
      displayName: "Ada",
      celeaiPreview: true,
      voiceId: "alloy",
      spendingLimit: 10,
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.value.displayName, "Ada");
    assert.equal("celeaiPreview" in parsed.value, false);
    assert.equal("voiceId" in parsed.value, false);
    assert.equal("spendingLimit" in parsed.value, false);
  });

  it("rejects a completed outcome in the sqlite refusal log", () => {
    const { dir, sqlite } = openMigrationDb();
    try {
      sqlite
        .prepare(
          `INSERT INTO celepocket_autonomy_refusals (id, userId, toolName, outcome, createdAt)
           VALUES (?, ?, ?, 'refused', CURRENT_TIMESTAMP)`
        )
        .run("log-1", "user-a", "calendar.google.insert");
      assert.throws(() => {
        sqlite
          .prepare(
            `INSERT INTO celepocket_autonomy_refusals (id, userId, toolName, outcome, createdAt)
             VALUES (?, ?, ?, 'completed', CURRENT_TIMESTAMP)`
          )
          .run("log-2", "user-a", "calendar.google.insert");
      });
      assert.throws(() => {
        sqlite
          .prepare(
            `INSERT INTO celepocket_autonomy_refusals (id, userId, toolName, outcome, createdAt)
             VALUES (?, ?, ?, 'success', CURRENT_TIMESTAMP)`
          )
          .run("log-3", "user-a", "mail.send");
      });
      const stored = sqlite
        .prepare(`SELECT outcome FROM celepocket_autonomy_refusals`)
        .all() as Array<{ outcome: string }>;
      assert.deepEqual(
        stored.map((row) => row.outcome),
        ["refused"]
      );
    } finally {
      sqlite.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("CelePocket autonomy centre surface", () => {
  it("renders preferences and the refusal state with 44px controls", () => {
    const centre = fs.readFileSync(
      path.join(process.cwd(), "src/components/celepocket/celepocket-autonomy-centre.tsx"),
      "utf8"
    );
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/app/dashboard/celepocket/page.tsx"),
      "utf8"
    );
    const attemptRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/v2/celepocket/autonomy/attempt/route.ts"),
      "utf8"
    );
    const preferenceRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/v2/celepocket/preferences/route.ts"),
      "utf8"
    );

    assert.match(page, /CelePocketAutonomyCentre/);
    assert.match(centre, /celepocketCopy\("noEventRequired"/);
    assert.match(centre, /celepocketCopy\("noExternalAction"/);
    assert.match(centre, /min-h-\[44px\]/);
    assert.match(centre, /Autonomy Centre/);
    assert.doesNotMatch(centre, /fetch\(\s*["']https?:/);
    assert.doesNotMatch(centre, /@\/lib\/prisma/);
    assert.doesNotMatch(centre, /status:\s*"completed"/);
    assert.doesNotMatch(centre, /success:\s*true/);

    assert.match(attemptRoute, /getSession/);
    assert.match(attemptRoute, /refuseCelePocketExternalTool/);
    assert.match(attemptRoute, /autonomyPublicBody/);
    assert.doesNotMatch(attemptRoute, /success:\s*true/);
    assert.doesNotMatch(attemptRoute, /NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW\s*=/);
    assert.match(preferenceRoute, /replaceCelePocketPreferences/);
    assert.doesNotMatch(preferenceRoute, /celeaiPreview:\s*true/);
    assert.doesNotMatch(
      fs.readFileSync(path.join(process.cwd(), "src/services/celepocket/preferences.ts"), "utf8"),
      /fetch\(|googleapis|graph\.microsoft|openai/i
    );
  });
});
