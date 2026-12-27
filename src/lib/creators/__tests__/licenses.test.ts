import test from "node:test";
import assert from "node:assert/strict";
import { licenseRequiresPayment, resolveLicenseType } from "../licenses";

test("a priced or premium template cannot stay licensed as free", () => {
  assert.equal(resolveLicenseType({ licenseType: "FREE", isPremium: true, price: 49 }), "PREMIUM");
  assert.equal(resolveLicenseType({ licenseType: "FREE", isPremium: false, price: 19 }), "PREMIUM");
  assert.equal(resolveLicenseType({ licenseType: "FREE", isPremium: false, price: 0 }), "FREE");
  assert.equal(resolveLicenseType({ licenseType: "PER_EVENT", isPremium: true, price: 29 }), "PER_EVENT");
});

test("any positive price requires payment before a license is granted", () => {
  assert.equal(licenseRequiresPayment("FREE", 4900), true);
  assert.equal(licenseRequiresPayment("PREMIUM", 4900), true);
  assert.equal(licenseRequiresPayment("FREE", 0), false);
  assert.equal(licenseRequiresPayment("PREMIUM", 0), false);
});
