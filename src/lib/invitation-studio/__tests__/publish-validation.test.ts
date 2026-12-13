import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPublishChecklist } from "@/lib/invitation-studio/publish-validation";
import type { StudioPublishContext } from "@/lib/invitation-studio/publish-validation";

const CEREMONY = new Date("2026-08-15T14:30:00.000Z");

function dateItem(eventDate: StudioPublishContext["eventDate"]) {
  const item = buildPublishChecklist({
    design: {
      layout: "classic-gold",
      colors: {
        primary: "#111111",
        secondary: "#222222",
        accent: "#333333",
        background: "#ffffff",
        text: "#111111",
      },
    },
    eventTitle: "Ama & Kofi",
    hostName: "Ama",
    eventDate,
  }).find((entry) => entry.id === "date");
  assert.ok(item);
  return item;
}

describe("publish checklist ceremony date", () => {
  it("does not count a missing, blank, placeholder, or unparseable date as complete", () => {
    const missing = [
      undefined,
      null,
      "",
      "   ",
      "TBD",
      "tbd",
      "T.B.D.",
      "not-a-date",
      "soon",
      "2026-02-31",
      "13/13/2026",
      new Date("not-a-date"),
    ];

    for (const value of missing) {
      const item = dateItem(value);
      assert.equal(item.severity, "warning", `expected warning for ${String(value)}`);
      assert.equal(item.detail, "Countdown and calendar work best with a date.");
    }

    // Studio passes startDateRaw ?? startDate, and an empty order uses the display placeholder.
    const startDateRaw = undefined;
    const startDate = "TBD";
    assert.equal(dateItem(startDateRaw ?? startDate).severity, "warning");
  });

  it("counts a real ISO or calendar date as a completed ceremony date", () => {
    const present = [
      "2026-08-15T14:30:00.000Z",
      "2026-08-15",
      "2026-08-15T14:30:00+00:00",
      "2024-02-29",
      CEREMONY,
      CEREMONY.toLocaleDateString(),
      CEREMONY.toLocaleDateString("en-US"),
      CEREMONY.toLocaleDateString("en-GB"),
      CEREMONY.toLocaleDateString("en-GH"),
      "15 Aug 2026",
      "August 15, 2026",
      "8/15/2026",
      "15/08/2026",
    ];

    for (const value of present) {
      const label = value instanceof Date ? value.toISOString() : value;
      const item = dateItem(value);
      assert.equal(item.severity, "ok", `expected a completed date for ${label}`);
      assert.equal(item.detail, "Date set");
    }
  });
});
