import test from "node:test";
import assert from "node:assert/strict";
import { allDefaultAgreements, mergeWithDefaultAgreements } from "../policy";
import { DEFAULT_ACTIVE_CREATOR_SHARE_BPS } from "@/lib/creators/commission";

test("seeded defaults keep template sales at 15/85 and other categories independent", () => {
  const defaults = allDefaultAgreements();
  const template = defaults.find((row) => row.businessCategory === "CREATOR_TEMPLATE");
  const vendor = defaults.find((row) => row.businessCategory === "VENDOR_SERVICE");
  const tickets = defaults.find((row) => row.businessCategory === "EVENT_TICKET");
  assert.equal(template?.creatorShareBps, DEFAULT_ACTIVE_CREATOR_SHARE_BPS);
  assert.equal(template?.platformShareBps, 1500);
  assert.equal(template?.isActive, true);
  assert.equal(template?.proposedForFounderReview, false);
  assert.equal(vendor?.platformShareBps, 1000);
  assert.equal(tickets?.platformShareBps, 500);
});

test("merge does not overwrite an admin-changed default row", () => {
  const existing = allDefaultAgreements().map((row) =>
    row.businessCategory === "CREATOR_TEMPLATE" ? { ...row, creatorShareBps: 8000, platformShareBps: 2000 } : row
  );
  const merged = mergeWithDefaultAgreements(existing);
  const template = merged.find((row) => row.businessCategory === "CREATOR_TEMPLATE");
  assert.equal(template?.creatorShareBps, 8000);
  assert.equal(merged.filter((row) => row.businessCategory === "CREATOR_TEMPLATE").length, 1);
});
