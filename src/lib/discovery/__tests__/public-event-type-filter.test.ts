import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EVENT_TYPES } from "@/lib/constants";
import {
  isPublicEventOverflowType,
  isPublicEventPrimaryType,
  PUBLIC_EVENT_PRIMARY_TYPE_VALUES,
  publicEventOverflowTypes,
  publicEventPrimaryTypes,
} from "../public-event-type-filter";

describe("public event type filter split", () => {
  it("keeps wedding, funeral, and birthday as one-tap primary types", () => {
    assert.deepEqual([...PUBLIC_EVENT_PRIMARY_TYPE_VALUES], ["WEDDING", "FUNERAL", "BIRTHDAY"]);
    assert.deepEqual(
      publicEventPrimaryTypes().map((item) => item.value),
      ["WEDDING", "FUNERAL", "BIRTHDAY"]
    );
  });

  it("places every remaining existing event type in overflow without inventing types", () => {
    const overflow = publicEventOverflowTypes().map((item) => item.value);
    const expected = EVENT_TYPES.map((item) => item.value).filter(
      (value) => !PUBLIC_EVENT_PRIMARY_TYPE_VALUES.includes(value as (typeof PUBLIC_EVENT_PRIMARY_TYPE_VALUES)[number])
    );
    assert.deepEqual(overflow, expected);
    assert.equal(publicEventPrimaryTypes().length + overflow.length, EVENT_TYPES.length);
    assert.equal(isPublicEventPrimaryType("WEDDING"), true);
    assert.equal(isPublicEventOverflowType("CONCERT"), true);
    assert.equal(isPublicEventOverflowType("WEDDING"), false);
    assert.equal(isPublicEventOverflowType(""), false);
  });
});
