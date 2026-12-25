import test from "node:test";
import assert from "node:assert/strict";
import {
  majorToMinor,
  marketplacePriceBounds,
  parseCreatorSellingPrice,
  quoteCreatorNetEarnings,
  CREATOR_PROMOTIONS_LIVE,
  CELEPOCKET_PRICE_RECOMMENDATIONS_LIVE,
} from "../pricing";
import { DEFAULT_ACTIVE_CREATOR_SHARE_BPS, DEFAULT_POLICY_IS_IRREVERSIBLE } from "../commission";

test("calculator uses integer minor units and floor rounding of 15/85 net", () => {
  const quote = quoteCreatorNetEarnings({
    sellingPriceMinor: 10001,
    creatorShareBps: DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
    processorFeeMinor: 0,
    taxMinor: 0,
  });
  assert.equal(quote.netMinor, 10001);
  assert.equal(quote.creatorMinor, 8500);
  assert.equal(quote.platformMinor, 1501);
  assert.equal(quote.creatorMinor + quote.platformMinor, quote.netMinor);
  assert.equal(quote.commissionPercent, 15);
  assert.equal(quote.promotionsApplied, false);
  assert.equal(quote.celepocketRecommendationLive, false);
});

test("disclosed processor fees reduce net before the 15/85 split", () => {
  const quote = quoteCreatorNetEarnings({
    sellingPriceMinor: 10000,
    creatorShareBps: 8500,
    processorFeeMinor: 200,
    taxMinor: 0,
  });
  assert.equal(quote.netMinor, 9800);
  assert.equal(quote.creatorMinor, 8330);
  assert.equal(quote.platformMinor, 1470);
});

test("major-to-minor conversion is deterministic to two decimal places", () => {
  assert.equal(majorToMinor("10.10", "GHS"), 1010);
  assert.equal(majorToMinor("10.1", "GHS"), 1010);
  assert.equal(majorToMinor(10.1, "GHS"), 1010);
  assert.equal(majorToMinor("0.00", "GHS"), 0);
});

test("paid prices respect marketplace min/max; free stays zero", () => {
  const paidLow = parseCreatorSellingPrice({ licenseType: "PREMIUM", priceMinor: 50 });
  assert.equal(paidLow.ok, false);
  const paidOk = parseCreatorSellingPrice({ licenseType: "EXCLUSIVE", priceMinor: 5000 });
  assert.equal(paidOk.ok, true);
  if (paidOk.ok) assert.equal(paidOk.priceMinor, 5000);
  const free = parseCreatorSellingPrice({ licenseType: "FREE", priceMinor: 0 });
  assert.equal(free.ok, true);
  const freePriced = parseCreatorSellingPrice({ licenseType: "FREE", priceMinor: 100 });
  assert.equal(freePriced.ok, false);
});

test("admin min/max override default bounds", () => {
  const bounds = marketplacePriceBounds([
    {
      id: "agr",
      creatorShareBps: 8500,
      platformShareBps: 1500,
      holdDays: 7,
      isActive: true,
      effectiveFrom: new Date("2020-01-01"),
      effectiveTo: null,
      templateId: null,
      productType: null,
      businessCategory: "CREATOR_TEMPLATE",
      proposedForFounderReview: false,
      minPriceMinor: 2500,
      maxPriceMinor: 9000,
    },
  ]);
  assert.equal(bounds.minPriceMinor, 2500);
  assert.equal(bounds.maxPriceMinor, 9000);
  assert.equal(bounds.source, "admin_policy");
});

test("promotions and CelePocket recommendations are not live; default 15/85 is configurable", () => {
  assert.equal(CREATOR_PROMOTIONS_LIVE, false);
  assert.equal(CELEPOCKET_PRICE_RECOMMENDATIONS_LIVE, false);
  assert.equal(DEFAULT_POLICY_IS_IRREVERSIBLE, false);
});
