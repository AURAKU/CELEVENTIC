import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("ticket offer list bounds", () => {
  it("caps the full event offer list so studio loads stay bounded", () => {
    const source = readFileSync(new URL("../ticket-offer.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("async listEventOffers"),
      source.indexOf("assertPurchasable")
    );
    assert.match(list, /prisma\.ticket\.findMany/);
    assert.match(list, /take:\s*500/);
    assert.match(list, /orderBy:\s*\[\s*\{\s*price:\s*"asc"\s*\}/);
  });
});
