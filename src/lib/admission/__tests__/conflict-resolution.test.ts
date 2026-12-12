import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { statusForClearedConflict } from "../conflict-resolution";

describe("status after a disconnected-scanner review is cleared", () => {
  it("keeps a full party admitted", () => {
    assert.equal(statusForClearedConflict(1, 1), "ADMITTED");
    assert.equal(statusForClearedConflict(4, 4), "ADMITTED");
  });

  it("keeps a partial party partial", () => {
    assert.equal(statusForClearedConflict(2, 4), "PARTIALLY_ADMITTED");
  });

  it("returns an unused pass to active", () => {
    assert.equal(statusForClearedConflict(0, 1), "ACTIVE");
    assert.equal(statusForClearedConflict(0, 0), "ACTIVE");
  });
});
