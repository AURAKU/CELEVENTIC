import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CELEYOU_EXCHANGE_CARD_PAGE_SIZE, exchangeCardListWindow } from "../connect.service";

describe("CeleYou exchange card page", () => {
  it("keeps an empty roster on the first page", () => {
    const window = exchangeCardListWindow(4, CELEYOU_EXCHANGE_CARD_PAGE_SIZE, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.limit, CELEYOU_EXCHANGE_CARD_PAGE_SIZE);
  });

  it("clamps a page past the end", () => {
    const window = exchangeCardListWindow(9, CELEYOU_EXCHANGE_CARD_PAGE_SIZE, CELEYOU_EXCHANGE_CARD_PAGE_SIZE + 1);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, CELEYOU_EXCHANGE_CARD_PAGE_SIZE);
  });

  it("pages the share list and still resolves the selected card on its own", () => {
    const source = readFileSync(new URL("../connect.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("async function listExchangeableVisitorCards"),
      source.indexOf("export async function confirmCeleYouExchange")
    );
    const pick = source.slice(
      source.indexOf("async function pickVisitorCard"),
      source.indexOf("async function listExchangeableVisitorCards")
    );
    assert.match(list, /reachable\.length/);
    assert.match(list, /exchangeCardListWindow/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /page: window\.page/);
    assert.match(pick, /findFirst/);
    assert.equal(pick.includes("findMany"), false);
    assert.equal(
      list.includes("findMany({\n    where: { userId, deletedAt: null, adminSuspendedAt: null },\n    orderBy: { updatedAt: \"desc\" },\n  })"),
      false
    );

    const view = readFileSync(
      new URL("../../../components/digital-business-card/digital-card-connect-exchange.tsx", import.meta.url),
      "utf8"
    );
    assert.match(view, /No CeleYou to share yet\./);
    assert.match(view, /No CeleYou on this page\./);
    assert.match(view, /Previous/);
    assert.match(view, /Next/);
    assert.match(view, /pages > 1/);
    assert.match(view, /setCardPage\(next\.cardPage\)/);
    assert.match(view, /visitorCardId/);
  });
});
