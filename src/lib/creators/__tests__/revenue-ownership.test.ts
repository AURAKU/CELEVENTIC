import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateCheckoutLines,
  assertTemplateRevenueNotMixedWithTickets,
  creatorEarnsFromStream,
  CREATOR_EARNINGS_WALLET_KIND,
  EVENT_WALLET_KIND,
} from "../revenue-ownership";

test("template licensing is itemized separately from ticket proceeds", () => {
  const allocation = allocateCheckoutLines([
    { stream: "TEMPLATE_LICENSE", amountMinor: 10000, currency: "GHS" },
    { stream: "EVENT_TICKET", amountMinor: 50000, currency: "GHS" },
    { stream: "TICKETING_SERVICE_FEE", amountMinor: 2500, currency: "GHS" },
    { stream: "ADMISSION_TICKET", amountMinor: 50000, currency: "GHS" },
    { stream: "SUBSCRIPTION", amountMinor: 12000, currency: "GHS" },
    { stream: "STORAGE", amountMinor: 800, currency: "GHS" },
    { stream: "EVENT_PACKAGE", amountMinor: 20000, currency: "GHS" },
  ]);
  assert.equal(allocation.templateLicenseMinor, 10000);
  assert.equal(allocation.creatorEligibleMinor, 10000);
  assert.equal(allocation.eventTicketProceedsMinor, 50000);
  assert.equal(allocation.mixedLedgers, false);
  assert.equal(creatorEarnsFromStream("TEMPLATE_LICENSE"), true);
  assert.equal(creatorEarnsFromStream("EVENT_TICKET"), false);
  assert.equal(creatorEarnsFromStream("ADMISSION_TICKET"), false);
  assert.notEqual(CREATOR_EARNINGS_WALLET_KIND, EVENT_WALLET_KIND);
  assertTemplateRevenueNotMixedWithTickets(allocation);
});
