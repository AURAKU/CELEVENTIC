import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";

describe("CP-4 local calendar", () => {
  it("creates events, detects conflicts, keeps external providers disconnected", async () => {
    let user: { id: string } | null = null;
    try {
      user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!user) {
      assert.ok(true, "skipped — no users");
      return;
    }

    await celePocketCalendarService.ensureProfile(user.id);
    await prisma.celePocketCalendarEvent.deleteMany({ where: { userId: user.id } });

    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 2);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const a = await celePocketCalendarService.createEvent(user.id, {
      title: "CP4 Meeting A",
      kind: "MEETING",
      startsAt: start,
      endsAt: end,
      idempotencyKey: `cp4-a-${Date.now()}`,
    });
    assert.ok(a.id);
    assert.equal(a.conflictCount, 0);

    const b = await celePocketCalendarService.createEvent(user.id, {
      title: "CP4 Overlap",
      kind: "APPOINTMENT",
      startsAt: new Date(start.getTime() + 15 * 60 * 1000),
      endsAt: new Date(end.getTime() + 15 * 60 * 1000),
      idempotencyKey: `cp4-b-${Date.now()}`,
    });
    assert.ok(b.conflictCount >= 1);

    const week = await celePocketCalendarService.listView(user.id, { view: "week" });
    assert.ok(week.items.some((i) => i.id === a.id));

    const accounts = await celePocketCalendarService.listProviderAccounts(user.id);
    const google = accounts.find((x) => x.provider === "GOOGLE");
    const microsoft = accounts.find((x) => x.provider === "MICROSOFT");
    const local = accounts.find((x) => x.provider === "LOCAL");
    assert.equal(google?.status, "DISCONNECTED");
    assert.equal(microsoft?.status, "DISCONNECTED");
    assert.equal(local?.status, "CONNECTED");
  });
});
