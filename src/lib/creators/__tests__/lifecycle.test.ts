import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionLifecycle,
  isCatalogueVisible,
  mapLegacyApproval,
  toLegacyApprovalStatus,
} from "../lifecycle";

test("creator can submit a draft and cannot self-publish", () => {
  assert.equal(canTransitionLifecycle("DRAFT", "SUBMITTED", "creator"), true);
  assert.equal(canTransitionLifecycle("SUBMITTED", "PUBLISHED", "creator"), false);
  assert.equal(canTransitionLifecycle("APPROVED", "PUBLISHED", "admin"), true);
});

test("legacy APPROVED templates remain catalogue visible", () => {
  assert.equal(isCatalogueVisible("APPROVED", true), true);
  assert.equal(isCatalogueVisible("PUBLISHED", true), true);
  assert.equal(isCatalogueVisible("DRAFT", true), false);
  assert.equal(isCatalogueVisible("PUBLISHED", false), false);
  assert.equal(isCatalogueVisible("DRAFT", true, "APPROVED"), true);
  assert.equal(isCatalogueVisible("DRAFT", false, "APPROVED"), false);
  assert.equal(isCatalogueVisible("UNPUBLISHED", true, "APPROVED"), false);
  assert.equal(isCatalogueVisible("DRAFT", true, "DRAFT"), false);
});

test("legacy PENDING maps to submitted without dropping existing rows", () => {
  assert.equal(mapLegacyApproval("PENDING"), "SUBMITTED");
  assert.equal(toLegacyApprovalStatus("SUBMITTED"), "PENDING");
  assert.equal(toLegacyApprovalStatus("PUBLISHED"), "APPROVED");
});
