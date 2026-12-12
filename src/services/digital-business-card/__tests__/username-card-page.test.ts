import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("CeleYou username primary-card page", () => {
  it("loads one page of retained cards and the current primary card", () => {
    const source = readFileSync(new URL("../username.service.ts", import.meta.url), "utf8");
    const start = source.indexOf("export async function getCeleYouAccountIdentity");
    const end = source.indexOf("export async function getCeleYouListIdentity");
    const identity = source.slice(start, end);
    assert.match(identity, /digitalBusinessCard\.count/);
    assert.match(identity, /take: window\.limit/);
    assert.match(identity, /celeYouPrimaryCardId/);
    assert.equal(identity.includes("findMany({\n    where: { userId, deletedAt: null },"), false);
  });
});
