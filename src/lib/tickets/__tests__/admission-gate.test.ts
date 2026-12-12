import test from "node:test";
import assert from "node:assert/strict";
import { credentialLogKind, sharedClassTokenBlocksAdmission } from "../admission-gate";

test("an issued credential is admitted on its own", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: true, orderCount: 4 }), false);
});

test("a shared code on a ticket that has orders does not admit", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: 1 }), true);
});

test("a studio pass with no orders stays scannable", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: 0 }), false);
});

test("a design studio credential is individual and carries no order", () => {
  assert.equal(credentialLogKind({ designStudio: true }), "design-studio");
  assert.equal(credentialLogKind({ orderId: "order-1", designStudio: true }), "order");
  assert.equal(credentialLogKind({ designStudio: false }), "none");
  assert.equal(JSON.stringify({ designStudio: true }).includes("token"), false);
});

test("a missing order count is refused", () => {
  assert.equal(sharedClassTokenBlocksAdmission({ hasCredential: false, orderCount: Number.NaN }), true);
});
