import test from "node:test";
import assert from "node:assert/strict";
import { sharedClassTokenBlocksAdmission } from "../admission-gate";

test("an issued credential is admitted on its own", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: true, orderCount: 4 }), false);
});

test("a shared code on a ticket that has orders does not admit", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: 1 }), true);
});

test("a studio pass with no orders stays scannable", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: 0 }), false);
});

test("a missing order count is refused", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: Number.NaN }), true);
});
