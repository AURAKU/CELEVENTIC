import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { uniqueAnalyticsIds } from "@/services/invitation-os/invitation-analytics.service";

describe("invitation analytics organizer scope", () => {
  it("keeps owned event and invitation ids even when the organizer has no store orders", () => {
    assert.deepEqual(
      uniqueAnalyticsIds(["evt-order", null, "evt-owned", "evt-order", undefined, ""]),
      ["evt-order", "evt-owned"]
    );
  });
});
