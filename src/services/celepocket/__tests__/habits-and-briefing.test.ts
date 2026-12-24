import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkInHabit, createHabit, createMemoryHabitStore, listHabits } from "../habits.service";
import { renderIconSvg } from "@/lib/icons/registry";

describe("CelePocket habits", () => {
  it("records one check-in per day and never invents a streak from empty data", () => {
    const store = createMemoryHabitStore();
    const habit = createHabit("user_1", "Walk", store, new Date("2026-12-24T08:00:00.000Z"));
    const first = checkInHabit("user_1", habit.id, store, new Date("2026-12-24T09:00:00.000Z"));
    const again = checkInHabit("user_1", habit.id, store, new Date("2026-12-24T18:00:00.000Z"));
    assert.equal(first?.checkIns.length, 1);
    assert.equal(again?.checkIns.length, 1);
    assert.equal(listHabits("user_2", store).length, 0);
  });
});

describe("Icon export variants", () => {
  it("keeps the CelePocket silhouette while changing paint for mono", () => {
    const color = renderIconSvg("ai-spark", 24);
    const mono = renderIconSvg("ai-spark", 24, { variant: "mono" });
    assert.match(color, /aria-label="CelePocket"/);
    assert.match(mono, /currentColor/);
    assert.match(mono, /does not claim trademark registration/);
  });
});
