import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { celeYouPaymentListWindow } from "../smartcard-billing.service";

describe("CeleYou payment history page", () => {
  it("keeps an empty history on the first page", () => {
    const window = celeYouPaymentListWindow(4, 20, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
  });

  it("clamps a page past the end", () => {
    const window = celeYouPaymentListWindow(9, 20, 21);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 20);
  });

  it("counts CeleYou charges in the database instead of the newest advertising rows", () => {
    const source = readFileSync(new URL("../smartcard-billing.service.ts", import.meta.url), "utf8");
    assert.match(source, /path: "\$\.kind"/);
    assert.match(source, /path: "\$\.cardId"/);
    assert.match(source, /prisma\.payment\.count/);
    assert.match(source, /take: window\.limit/);
    assert.equal(source.includes("take: 200"), false);
  });
});
