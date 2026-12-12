import test from "node:test";
import assert from "node:assert/strict";
import {
  assertCommercialCapacity,
  capacityUpgrade,
  credentialEffect,
  manualSoldOutDecision,
  promotionTarget,
  publicAvailability,
  publicSalesAccess,
  readCommercialPolicy,
  ticketSerial,
  transfersAllowed,
  writeCommercialPolicy,
} from "../commercial-campaign";

const openSnapshot = {
  quantity: 2,
  classSold: 1,
  classPending: 0,
  classCapacity: 10,
  eventIssued: 4,
  issuanceAllowance: 20,
  venueCapacity: 20,
  sessionIssued: 4,
  sessionCapacity: 20,
  customerHeld: 0,
  perCustomerLimit: 4,
  manualSoldOut: false,
  buyerIdentified: true,
};

test("policy round-trip keeps unrelated eligibility keys", () => {
  const raw = writeCommercialPolicy(JSON.stringify({ membership: "gold" }), {
    visibility: "unlisted",
    manualSoldOut: true,
    venueCapacity: 80,
  });
  const parsed = JSON.parse(raw) as { membership: string; commercial: { visibility: string } };
  assert.equal(parsed.membership, "gold");
  assert.equal(parsed.commercial.visibility, "unlisted");
  assert.equal(readCommercialPolicy(raw).manualSoldOut, true);
  assert.equal(readCommercialPolicy(raw).venueCapacity, 80);
});

test("allowance, venue, session, and customer limits reject before inventory is mutated", () => {
  assert.doesNotThrow(() => assertCommercialCapacity(openSnapshot));
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, eventIssued: 19 }),
    /Issuance allowance exceeded/
  );
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, venueCapacity: 5 }),
    /Venue capacity exceeded/
  );
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, sessionCapacity: 5 }),
    /Session capacity exceeded/
  );
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, customerHeld: 3 }),
    /Purchase limit exceeded/
  );
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, buyerIdentified: false }),
    /Customer identity is required/
  );
});

test("manual sold out does not rewrite the sold count", () => {
  const decision = manualSoldOutDecision(6, true, 40);
  assert.equal(decision.soldCount, 6);
  assert.equal(decision.inventoryState, "SOLD_OUT");
  assert.throws(
    () => assertCommercialCapacity({ ...openSnapshot, manualSoldOut: true, classSold: 6 }),
    /marked sold out/
  );
});

test("capacity upgrade preserves sold tickets and a manual sold-out flag", () => {
  const raised = capacityUpgrade({
    soldCount: 8,
    nextMax: 20,
    manualSoldOut: false,
    inventoryState: "SOLD_OUT",
  });
  assert.equal(raised.maxQuantity, 20);
  assert.equal(raised.inventoryState, "ON_SALE");
  assert.equal(raised.reopen, true);
  const held = capacityUpgrade({
    soldCount: 8,
    nextMax: 20,
    manualSoldOut: true,
    inventoryState: "SOLD_OUT",
  });
  assert.equal(held.inventoryState, "SOLD_OUT");
  assert.equal(held.reopen, false);
  assert.throws(
    () => capacityUpgrade({ soldCount: 8, nextMax: 7, manualSoldOut: false, inventoryState: "ON_SALE" }),
    /cannot drop below/
  );
});

test("visibility and promotion stay on the sales page", () => {
  assert.equal(publicSalesAccess({ eventStatus: "PUBLISHED", isPublic: false, visibility: "unlisted" }), "unlisted");
  assert.equal(publicSalesAccess({ eventStatus: "PUBLISHED", isPublic: true, visibility: "private" }), "hidden");
  assert.equal(publicSalesAccess({ eventStatus: "DRAFT", isPublic: true, visibility: "public" }), "hidden");
  assert.equal(publicSalesAccess({ eventStatus: "LIVE", isPublic: true, visibility: null }), "listed");
  assert.equal(
    promotionTarget("https://www.celeventic.com/", "night-market"),
    "https://www.celeventic.com/events/night-market"
  );
  assert.equal(promotionTarget("https://www.celeventic.com", "night-market").includes("qr"), false);
});

test("a credential serial is stable and is not an admission token", () => {
  const id = "cm4ticketcredential01";
  assert.equal(ticketSerial(id), ticketSerial(id));
  assert.notEqual(ticketSerial(id), ticketSerial(`${id}x`));
  assert.equal(ticketSerial(id).startsWith("CV-"), true);
  assert.equal(ticketSerial(id).includes("qr"), false);
});

test("refunded, revoked, and complimentary credentials follow one rule", () => {
  assert.deepEqual(credentialEffect("complimentary"), { countsAsIssued: true, admits: true });
  assert.deepEqual(credentialEffect("paid"), { countsAsIssued: true, admits: true });
  assert.deepEqual(credentialEffect("refunded"), { countsAsIssued: false, admits: false });
  assert.deepEqual(credentialEffect("revoked"), { countsAsIssued: false, admits: false });
  assert.deepEqual(credentialEffect("cancelled"), { countsAsIssued: false, admits: false });
  assert.equal(publicAvailability({ remaining: 4, manualSoldOut: true, inventoryState: "ON_SALE" }).availability, "sold_out");
});

test("transfers stay allowed until the organizer turns them off", () => {
  assert.equal(transfersAllowed("{}"), true);
  assert.equal(transfersAllowed(null), true);
  const closed = writeCommercialPolicy("{}", { transfersEnabled: false });
  assert.equal(transfersAllowed(closed), false);
  const opened = writeCommercialPolicy(closed, { transfersEnabled: true });
  assert.equal(transfersAllowed(opened), true);
});
