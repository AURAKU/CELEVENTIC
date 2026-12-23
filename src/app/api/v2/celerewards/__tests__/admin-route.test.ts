import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("CeleRewards admin route", () => {
  it("checks the existing admin session helper before reading rewards", () => {
    const src = readFileSync(new URL("../admin/route.ts", import.meta.url), "utf8");
    const gate = src.indexOf("requireAdminSession");
    const read = src.indexOf("listCeleRewardsAdminSummary");
    assert.ok(gate >= 0, "requireAdminSession");
    assert.ok(read > gate, "admin helper runs before the rewards read");
    assert.match(src, /from "@\/lib\/require-admin"/);
    assert.equal(src.includes("x-admin"), false);
    assert.equal(src.includes("skipAuth"), false);
    assert.equal(/role\s*===\s*["']ADMIN["']/.test(src), false);
  });

  it("keeps balance and redemption routes authenticated under /api/v2/celerewards", () => {
    const balance = readFileSync(new URL("../route.ts", import.meta.url), "utf8");
    const redeem = readFileSync(new URL("../redeem/route.ts", import.meta.url), "utf8");
    assert.match(balance, /getSession/);
    assert.match(balance, /listCeleRewardsBalance/);
    assert.match(redeem, /getSession/);
    assert.match(redeem, /requestCeleRewardsRedemption/);
    assert.equal(balance.includes("requireAdminSession"), false);
    assert.equal(redeem.includes("@/services/celewallet"), false);
  });
});
