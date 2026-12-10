import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ECOSYSTEM_FEATURE_DEFINITIONS } from "@/lib/ecosystem/feature-flags";
import { prisma } from "@/lib/prisma";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";
import {
  executeLocalCommand,
  gateLocalCommand,
  interpretLocalCommand,
  isDueTask,
  selectDueTasks,
} from "@/services/celepocket/local-command";

const NOW = new Date("2026-12-10T12:00:00.000Z");

describe("CelePocket local command parser and confirm gate", () => {
  it("keeps the CelePocket preview flag off by default", () => {
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.defaultEnabled, false);
  });

  it("parses the four local actions and keeps typed text intact", () => {
    const created = interpretLocalCommand(
      "create task Call Ama due 2026-12-11T09:00:00.000Z remind 2026-12-11T08:00:00.000Z"
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.action.kind, "create_task");
    if (created.action.kind !== "create_task") return;
    assert.equal(created.action.title, "Call Ama");
    assert.equal(created.action.dueAt, "2026-12-11T09:00:00.000Z");
    assert.equal(created.action.remindAt, "2026-12-11T08:00:00.000Z");
    assert.equal(created.mutates, true);

    const dated = interpretLocalCommand("add task File taxes due 2026-12-11");
    assert.equal(dated.ok, true);
    if (dated.ok && dated.action.kind === "create_task") {
      assert.equal(dated.action.dueAt, "2026-12-11T09:00:00.000Z");
      assert.equal(dated.action.title, "File taxes");
    }

    const named = interpretLocalCommand('complete task "Buy milk"');
    assert.equal(named.ok, true);
    if (named.ok && named.action.kind === "complete_task") {
      assert.equal(named.action.taskRef, "Buy milk");
    }

    const memory = interpretLocalCommand("remember that I need to pay rent");
    assert.equal(memory.ok, true);
    if (memory.ok && memory.action.kind === "save_memory") {
      assert.equal(memory.action.content, "I need to pay rent");
    }

    const due = interpretLocalCommand("what is due");
    assert.equal(due.ok, true);
    if (due.ok) {
      assert.equal(due.action.kind, "list_due");
      assert.equal(due.mutates, false);
    }
  });

  it("refuses payments, messages, biometrics, and external runtime claims", () => {
    const cases: Array<[string, string]> = [
      ["pay Ama 20", "payment"],
      ["send money to Kofi", "payment"],
      ["make a payment to Ama", "payment"],
      ["message Ama hello", "message"],
      ["send a message to Kofi", "message"],
      ["tell Ama the gate changed", "message"],
      ["scan my palm", "biometric"],
      ["enroll my fingerprint", "biometric"],
      ["sync google calendar", "external_runtime"],
      ["connect microsoft outlook", "external_runtime"],
      ["the voice model ran", "external_runtime"],
      ["use gpt to plan my day", "external_runtime"],
      ["create task Call Ama and then pay her", "payment"],
      ["create task Buy milk and message Ama", "message"],
      ["delete all my tasks", "unsupported"],
    ];

    for (const [instruction, category] of cases) {
      const parsed = interpretLocalCommand(instruction);
      assert.equal(parsed.ok, false, instruction);
      if (!parsed.ok) assert.equal(parsed.category, category, instruction);
      const gated = gateLocalCommand(instruction, true);
      assert.equal(gated.outcome, "refused", instruction);
      assert.equal(gated.wrote, false, instruction);
      assert.equal(gated.remoteModelRan, false);
      assert.equal(gated.voiceModelRan, false);
      assert.equal(gated.externalCalendarRan, false);
      assert.equal(gated.providers.GOOGLE, "DISCONNECTED");
      assert.equal(gated.providers.MICROSOFT, "DISCONNECTED");
    }
  });

  it("allows a task or memory that merely mentions paying", () => {
    const task = interpretLocalCommand("create task Pay rent");
    assert.equal(task.ok, true);
    if (task.ok && task.action.kind === "create_task") assert.equal(task.action.title, "Pay rent");

    const memory = interpretLocalCommand("save memory Check the CelePay fees later");
    assert.equal(memory.ok, true);
    if (memory.ok && memory.action.kind === "save_memory") {
      assert.equal(memory.action.content, "Check the CelePay fees later");
    }
  });

  it("previews mutations unless confirm is exactly true, and does not write", async () => {
    for (const confirm of [false, undefined, "true", 1, null]) {
      const gated = gateLocalCommand("create task Buy milk", confirm);
      assert.equal(gated.outcome, "preview");
      assert.equal(gated.wrote, false);
      const executed = await executeLocalCommand({
        userId: "not-a-user",
        instruction: "remember that the gate code is 2214",
        confirm,
      });
      assert.equal(executed.outcome, "preview");
      assert.equal(executed.wrote, false);
      if (executed.outcome === "preview" && executed.action.kind === "save_memory") {
        assert.equal(executed.action.content, "the gate code is 2214");
      }
      assert.match(executed.outcome === "preview" ? executed.summary : "", /Nothing was written/);
    }

    const ready = gateLocalCommand("create task Buy milk", true);
    assert.equal(ready.outcome, "ready");
    assert.equal(ready.wrote, false);

    const listed = gateLocalCommand("list what is due", false);
    assert.equal(listed.outcome, "ready");
    assert.equal(listed.wrote, false);

    const vagueTime = gateLocalCommand("create task File taxes due tomorrow", true);
    assert.equal(vagueTime.outcome, "refused");
    assert.equal(vagueTime.wrote, false);
    if (vagueTime.outcome === "refused") {
      assert.match(vagueTime.reason, /explicit/i);
    }
  });

  it("selects overdue and due-today tasks without treating done work as due", () => {
    const tasks = [
      { id: "overdue", title: "Overdue", status: "OPEN", dueAt: "2026-12-09T09:00:00.000Z", remindAt: null },
      { id: "today", title: "Today", status: "IN_PROGRESS", dueAt: "2026-12-10T08:00:00.000Z", remindAt: null },
      { id: "tomorrow", title: "Tomorrow", status: "OPEN", dueAt: "2026-12-11T09:00:00.000Z", remindAt: null },
      { id: "done", title: "Done", status: "DONE", dueAt: "2026-12-09T09:00:00.000Z", remindAt: null },
      { id: "reminded", title: "Reminded", status: "OPEN", dueAt: null, remindAt: "2026-12-10T11:00:00.000Z" },
      { id: "later", title: "Later", status: "OPEN", dueAt: null, remindAt: "2026-12-10T18:00:00.000Z" },
    ];
    assert.equal(isDueTask(tasks[2]!, NOW), false);
    assert.equal(isDueTask(tasks[3]!, NOW), false);
    assert.equal(isDueTask(tasks[5]!, NOW), false);
    const due = selectDueTasks(tasks, NOW).map((task) => task.id);
    assert.deepEqual(due, ["overdue", "today", "reminded"]);
  });
});

describe("CelePocket confirmed local command on sqlite", () => {
  it("writes only after confirm when a local user exists", async (t) => {
    let users: Array<{ id: string }> = [];
    try {
      const tables = await prisma.$queryRaw<Array<{ name: string }>>`
        SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'
      `;
      if (!Array.isArray(tables) || tables.length === 0) {
        t.skip("local sqlite has no users table");
        return;
      }
      users = await prisma.user.findMany({
        take: 2,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
    } catch {
      t.skip("database unavailable");
      return;
    }
    if (users.length < 1) {
      t.skip("no local sqlite user");
      return;
    }

    const owner = users[0]!;
    const other = users[1]?.id ?? null;
    const stamp = `local-cmd-${Date.now()}`;
    const title = `Local command ${stamp}`;
    const instruction = `create task ${title} due 2026-12-10T08:00:00.000Z`;
    const memoryText = `${stamp} likes waakye`;
    let taskId: string | null = null;
    let memoryId: string | null = null;
    let createdProfile = false;
    let previousPrivacy: string | null = null;

    try {
      const existing = await prisma.celePocketAssistantProfile.findUnique({
        where: { userId: owner.id },
      });
      createdProfile = !existing;
      previousPrivacy = existing?.privacyJson ?? null;
      let privacy: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(previousPrivacy || "{}") as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          privacy = parsed as Record<string, unknown>;
        }
      } catch {
        privacy = {};
      }
      delete privacy.memoryDisabledAt;
      privacy.allowMemory = true;
      await prisma.celePocketAssistantProfile.upsert({
        where: { userId: owner.id },
        create: { userId: owner.id, privacyJson: JSON.stringify({ allowMemory: true }) },
        update: { privacyJson: JSON.stringify(privacy) },
      });

      const before = await prisma.celePocketTask.count({
        where: { userId: owner.id, title },
      });
      const preview = await executeLocalCommand({
        userId: owner.id,
        instruction,
        confirm: false,
        now: NOW,
      });
      assert.equal(preview.outcome, "preview");
      assert.equal(preview.wrote, false);
      const afterPreview = await prisma.celePocketTask.count({
        where: { userId: owner.id, title },
      });
      assert.equal(afterPreview, before);

      const created = await executeLocalCommand({
        userId: owner.id,
        instruction,
        confirm: true,
        now: NOW,
      });
      assert.equal(created.outcome, "completed");
      assert.equal(created.wrote, true);
      assert.equal(created.remoteModelRan, false);
      assert.equal(created.voiceModelRan, false);
      assert.equal(created.externalCalendarRan, false);
      if (created.outcome !== "completed" || !created.task) {
        assert.fail("confirmed create did not return a task");
      }
      assert.match(created.summary, /not contacted|stay disconnected/i);
      assert.doesNotMatch(created.summary, /voice model ran|synced your google|microsoft calendar updated/i);
      taskId = created.task.id;
      assert.equal(created.localCalendarBlock?.startsAt, "2026-12-10T08:00:00.000Z");
      assert.equal(
        created.localCalendarBlock?.endsAt,
        new Date(Date.parse("2026-12-10T08:00:00.000Z") + 30 * 60 * 1000).toISOString()
      );

      const stored = await prisma.celePocketTask.findFirst({
        where: { id: taskId, userId: owner.id },
      });
      assert.equal(stored?.title, title);
      assert.equal(stored?.status, "OPEN");
      const block = await prisma.celePocketCalendarEvent.findFirst({
        where: { userId: owner.id, linkedTaskId: taskId, cancelledAt: null },
      });
      assert.equal(block?.privacy, "PRIVATE");
      assert.equal(block?.kind, "APPOINTMENT");

      const accounts = await celePocketCalendarService.listProviderAccounts(owner.id);
      assert.equal(accounts.find((account) => account.provider === "GOOGLE")?.status, "DISCONNECTED");
      assert.equal(
        accounts.find((account) => account.provider === "MICROSOFT")?.status,
        "DISCONNECTED"
      );

      const listed = await executeLocalCommand({
        userId: owner.id,
        instruction: "what is due",
        confirm: false,
        now: NOW,
      });
      assert.equal(listed.outcome, "completed");
      assert.equal(listed.wrote, false);
      if (listed.outcome === "completed") {
        assert.equal(listed.items?.some((item) => item.id === taskId), true);
      }

      if (other) {
        const stolen = await executeLocalCommand({
          userId: other,
          instruction: `complete task ${taskId}`,
          confirm: true,
        });
        assert.equal(stolen.outcome, "blocked");
        assert.equal(stolen.wrote, false);
        const stillOpen = await prisma.celePocketTask.findFirst({
          where: { id: taskId, userId: owner.id },
        });
        assert.equal(stillOpen?.status, "OPEN");
      }

      const completed = await executeLocalCommand({
        userId: owner.id,
        instruction: `complete task ${title}`,
        confirm: true,
      });
      assert.equal(completed.outcome, "completed");
      assert.equal(completed.wrote, true);
      const done = await prisma.celePocketTask.findFirst({
        where: { id: taskId, userId: owner.id },
      });
      assert.equal(done?.status, "DONE");
      assert.ok(done?.completedAt);

      const memoryPreview = await executeLocalCommand({
        userId: owner.id,
        instruction: `remember that ${memoryText}`,
        confirm: false,
      });
      assert.equal(memoryPreview.outcome, "preview");
      assert.equal(memoryPreview.wrote, false);
      const memoryCountBefore = await prisma.celePocketMemory.count({
        where: { userId: owner.id, content: memoryText, deletedAt: null },
      });
      assert.equal(memoryCountBefore, 0);

      const saved = await executeLocalCommand({
        userId: owner.id,
        instruction: `remember that ${memoryText}`,
        confirm: true,
      });
      assert.equal(saved.outcome, "completed");
      assert.equal(saved.wrote, true);
      if (saved.outcome !== "completed" || !saved.memory) {
        assert.fail("confirmed memory was not saved");
      }
      memoryId = saved.memory.id;
      const memory = await prisma.celePocketMemory.findFirst({
        where: { id: memoryId, userId: owner.id },
      });
      assert.equal(memory?.kind, "EXPLICIT");
      assert.equal(memory?.source, "USER_ENTRY");
      assert.equal(memory?.content, memoryText);
      assert.equal(memory?.allowModelTrain, false);
    } finally {
      if (taskId) {
        await prisma.celePocketCalendarEvent.deleteMany({
          where: { userId: owner.id, linkedTaskId: taskId },
        });
        await prisma.celePocketTask.deleteMany({ where: { id: taskId, userId: owner.id } });
      }
      if (memoryId) {
        await prisma.celePocketMemoryAudit.deleteMany({ where: { memoryId } });
        await prisma.celePocketMemory.deleteMany({ where: { id: memoryId, userId: owner.id } });
      }
      if (createdProfile) {
        await prisma.celePocketAssistantProfile.update({
          where: { userId: owner.id },
          data: { privacyJson: "{}" },
        });
      } else if (previousPrivacy !== null) {
        await prisma.celePocketAssistantProfile.update({
          where: { userId: owner.id },
          data: { privacyJson: previousPrivacy },
        });
      }
    }
  });
});
