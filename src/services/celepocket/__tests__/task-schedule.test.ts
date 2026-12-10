import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { taskScheduleWindow } from "../task.service";

describe("CelePocket task scheduling", () => {
  it("does not invent a calendar block when the task has no time", () => {
    assert.equal(taskScheduleWindow(null, null), null);
  });

  it("uses the reminder as the start and the due time as the end", () => {
    const remind = new Date("2026-12-10T09:00:00.000Z");
    const due = new Date("2026-12-10T10:00:00.000Z");
    const window = taskScheduleWindow(due, remind);
    assert.equal(window?.startsAt.toISOString(), remind.toISOString());
    assert.equal(window?.endsAt.toISOString(), due.toISOString());
  });

  it("gives a due-only task a thirty minute local block", () => {
    const due = new Date("2026-12-10T09:00:00.000Z");
    const window = taskScheduleWindow(due, null);
    assert.equal(window?.startsAt.toISOString(), due.toISOString());
    assert.equal(window?.endsAt.getTime(), due.getTime() + 30 * 60 * 1000);
  });
});
