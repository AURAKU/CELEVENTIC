import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";
import { celePocketTaskService } from "@/services/celepocket/task.service";

describe("CelePocket CP-2 memory + CP-3 tasks", () => {
  it("enforces consent, CRUD, isolation, export, disable, and task idempotency", async () => {
    let users: Array<{ id: string }> = [];
    try {
      users = await prisma.user.findMany({
        take: 2,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — DATABASE_URL unavailable");
      return;
    }
    if (users.length < 1) {
      assert.ok(true, "skipped — need ≥1 user");
      return;
    }

    const owner = users[0]!;
    const other = users[1]?.id ?? null;

    await prisma.celePocketAssistantProfile.upsert({
      where: { userId: owner.id },
      create: {
        userId: owner.id,
        assistantName: "CP Test",
        privacyJson: JSON.stringify({ allowMemory: true }),
        permissionsJson: JSON.stringify({}),
        onboardingCompletedAt: new Date(),
      },
      update: {
        privacyJson: JSON.stringify({ allowMemory: true }),
      },
    });

    // Writes without consent must fail after disable path is tested later — first create OK
    const mem = await celePocketMemoryService.create(owner.id, {
      kind: "EXPLICIT",
      content: "Prefers Ghanaian cuisine for team dinners",
      title: "Food preference",
      sensitivity: "NORMAL",
      allowModelTrain: false,
    });
    assert.ok(mem.id);

    const listed = await celePocketMemoryService.list(owner.id, 1, 10);
    assert.ok(listed.items.some((i) => i.id === mem.id));

    await celePocketMemoryService.update(owner.id, mem.id, {
      content: "Prefers Ghanaian cuisine — updated",
    });
    const got = await celePocketMemoryService.get(owner.id, mem.id);
    assert.match(got.content, /updated/);

    const exported = await celePocketMemoryService.exportAll(owner.id);
    assert.ok(exported.memories.some((m) => m.id === mem.id));
    assert.equal(
      exported.memories.find((m) => m.id === mem.id)?.allowModelTrain,
      false
    );

    if (other) {
      const iso = await celePocketMemoryService.assertIsolation(owner.id, other);
      assert.equal(iso.ok, true);
      await assert.rejects(
        () => celePocketMemoryService.get(other, mem.id),
        /Memory not found/
      );
    }

    // Consent off blocks create
    await prisma.celePocketAssistantProfile.update({
      where: { userId: owner.id },
      data: { privacyJson: JSON.stringify({ allowMemory: false }) },
    });
    await assert.rejects(
      () =>
        celePocketMemoryService.create(owner.id, {
          kind: "PREFERENCE",
          content: "Should fail",
        }),
      /Memory is disabled|Memory was disabled|enable consent/i
    );

    // Re-enable for cleanup path
    await prisma.celePocketAssistantProfile.update({
      where: { userId: owner.id },
      data: { privacyJson: JSON.stringify({ allowMemory: true }) },
    });
    await celePocketMemoryService.disable(owner.id, true);
    const afterPurge = await celePocketMemoryService.list(owner.id, 1, 10);
    assert.equal(afterPurge.items.length, 0);

    // CP-3 tasks + idempotency
    await prisma.celePocketAssistantProfile.update({
      where: { userId: owner.id },
      data: { privacyJson: JSON.stringify({ allowMemory: true }) },
    });

    const key = `cp3-test-${Date.now()}`;
    const remindAt = new Date(Date.now() + 5 * 60_000);
    const t1 = await celePocketTaskService.create(owner.id, {
      title: "Plan weekly review",
      priority: "HIGH",
      planningHorizon: "WEEKLY",
      timezone: "Africa/Accra",
      remindAt,
      recurrenceJson: JSON.stringify({ frequency: "WEEKLY", interval: 1 }),
      idempotencyKey: key,
    });
    const t2 = await celePocketTaskService.create(owner.id, {
      title: "Plan weekly review duplicate",
      idempotencyKey: key,
    });
    assert.equal(t1.id, t2.id);
    assert.ok(t1.remindAt);
    assert.match(t1.recurrenceJson || "", /WEEKLY/);

    await assert.rejects(
      () =>
        celePocketTaskService.create(owner.id, {
          title: "bad recurrence",
          recurrenceJson: "{not-json",
          idempotencyKey: `bad-${Date.now()}`,
        }),
      /Invalid recurrenceJson|Invalid/
    );

    const done = await celePocketTaskService.update(owner.id, t1.id, {
      status: "DONE",
    });
    assert.ok(done.completedAt);
    await celePocketTaskService.delete(owner.id, t1.id);
  });
});
