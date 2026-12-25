import test from "node:test";
import assert from "node:assert/strict";
import { assembleSellerEarnings } from "../earnings";

test("unified earnings exclude sandbox and wholesale as live money", () => {
  const overview = assembleSellerEarnings([
    { category: "CREATOR_TEMPLATE", recordedMinor: 4250, pendingMinor: 0, availableMinor: 4250, transactionCount: 1 },
    { category: "VENDOR_SERVICE", recordedMinor: 1000, transactionCount: 1 },
    { category: "MERCHANT_PRODUCT", recordedMinor: 999999, transactionCount: 50 },
    { category: "WHOLESALE", recordedMinor: 888888, transactionCount: 12 },
  ]);
  const merchant = overview.categories.find((row) => row.category === "MERCHANT_PRODUCT");
  const wholesale = overview.categories.find((row) => row.category === "WHOLESALE");
  const creator = overview.categories.find((row) => row.category === "CREATOR_TEMPLATE");
  assert.equal(merchant?.recordedMinor, 0);
  assert.equal(merchant?.liveMoney, false);
  assert.equal(wholesale?.recordedMinor, 0);
  assert.equal(creator?.recordedMinor, 4250);
  assert.equal(overview.withdrawableMinor, 0);
  assert.equal(overview.payoutsEnabled, false);
  assert.equal(overview.simulatedEarningsIncluded, false);
});
