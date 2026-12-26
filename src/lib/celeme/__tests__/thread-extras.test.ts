import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createMemoryThreadExtrasStore,
  expiredMessageIds,
  eventIdForGroup,
  getThreadDisappear,
  linkGroupToEvent,
  markMessageExpiry,
  setThreadDisappear,
} from "../thread-extras";

describe("CeleMe thread extras", () => {
  it("stores disappearing timers without claiming encryption", () => {
    const store = createMemoryThreadExtrasStore();
    assert.equal(getThreadDisappear("t1", store), 0);
    assert.equal(setThreadDisappear("t1", 3600, store), 3600);
    assert.equal(getThreadDisappear("t1", store), 3600);
    setThreadDisappear("t1", 0, store);
    assert.equal(getThreadDisappear("t1", store), 0);
  });

  it("expires messages after the configured timer", () => {
    const store = createMemoryThreadExtrasStore();
    const now = Date.parse("2026-12-24T12:00:00.000Z");
    markMessageExpiry("m1", 3600, now, store);
    assert.deepEqual(expiredMessageIds(now + 1000, store), []);
    assert.deepEqual(expiredMessageIds(now + 3600 * 1000, store), ["m1"]);
  });

  it("links an authorized event group", () => {
    const store = createMemoryThreadExtrasStore();
    linkGroupToEvent("g1", "evt_1", store);
    assert.equal(eventIdForGroup("g1", store), "evt_1");
    assert.equal(eventIdForGroup("missing", store), null);
  });
});
