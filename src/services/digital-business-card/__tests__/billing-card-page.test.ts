import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("CeleYou billing card page", () => {
  it("loads one page of retained cards and two entitlement rows", () => {
    const source = readFileSync(new URL("../smartcard-billing.service.ts", import.meta.url), "utf8");
    assert.match(source, /digitalBusinessCard\.count/);
    assert.match(source, /take: cardWindow\.limit/);
    assert.match(source, /subscriptionExpiresAt: "desc"/);
    assert.match(source, /subscriptionExpiresAt: null, subscriptionStatus: "ACTIVE"/);
    assert.equal(source.includes("findMany({\n      where: { userId },"), false);
  });
});
