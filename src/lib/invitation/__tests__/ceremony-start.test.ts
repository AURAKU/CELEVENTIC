import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { formatEventDetailsTime } from "@/lib/invitation-blocks/event-details";
import {
  publishedCeremonyStart,
  publishedCeremonyStartIso,
} from "@/lib/invitation/ceremony-start";

const DAY = new Date("2026-08-15T00:00:00.000Z");

describe("published ceremony start", () => {
  it("folds the details-form clock onto the calendar day guests actually see", () => {
    const fromTimeInput = publishedCeremonyStart(DAY, "14:30");
    const fromTwelveHour = publishedCeremonyStart(DAY, "2:30 PM");
    assert.ok(fromTimeInput);
    assert.equal(fromTimeInput.toISOString(), "2026-08-15T14:30:00.000Z");
    assert.equal(fromTwelveHour?.toISOString(), fromTimeInput.toISOString());
    assert.equal(publishedCeremonyStartIso("2026-08-15T00:00:00.000Z", "14:30:00"), fromTimeInput.toISOString());

    // The published invite derives TIME from Event.startDate, not from order.eventTime.
    assert.equal(formatEventDetailsTime(undefined, fromTimeInput.toISOString()), "2:30 PM");
  });

  it("leaves a date-only instant alone when the host did not enter a clock", () => {
    assert.equal(publishedCeremonyStart(DAY, null)?.toISOString(), DAY.toISOString());
    assert.equal(publishedCeremonyStart(DAY, "   ")?.toISOString(), DAY.toISOString());
    assert.equal(publishedCeremonyStart(DAY, "25:99")?.toISOString(), DAY.toISOString());
    assert.equal(publishedCeremonyStart(null, "14:30"), null);
    assert.equal(publishedCeremonyStartIso(undefined, "14:30"), undefined);
  });

  it("is what first publish and later live sync write onto Event.startDate", () => {
    const publish = readFileSync(
      new URL("../../../services/invitations/invitation-order.service.ts", import.meta.url),
      "utf8"
    );
    const sync = readFileSync(
      new URL("../../../services/invitations/published-invitation-sync.service.ts", import.meta.url),
      "utf8"
    );
    assert.match(publish, /publishedCeremonyStart\(order\.eventDate, order\.eventTime\)/);
    assert.equal(publish.includes("startDate: order.eventDate ?? new Date()"), false);
    assert.match(sync, /publishedCeremonyStart\(order\.eventDate, order\.eventTime\)/);
    assert.equal(sync.includes("startDate: order.eventDate"), false);
  });
});
