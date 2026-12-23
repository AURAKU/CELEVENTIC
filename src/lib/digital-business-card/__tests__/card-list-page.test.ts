import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CELEYOU_OWNED_CARD_PAGE_SIZE, resolveOwnedCardListPage } from "@/lib/digital-business-card/card-list-page";

describe("owned CeleYou card list page", () => {
  it("keeps an empty collection on the first page", () => {
    const page = resolveOwnedCardListPage({ requestedPage: 4, total: 0 });
    assert.equal(page.page, 1);
    assert.equal(page.pages, 1);
    assert.equal(page.skip, 0);
    assert.equal(page.limit, CELEYOU_OWNED_CARD_PAGE_SIZE);
  });

  it("clamps a request past the end onto the last page", () => {
    const total = CELEYOU_OWNED_CARD_PAGE_SIZE + 1;
    const page = resolveOwnedCardListPage({ requestedPage: "99", total });
    assert.equal(page.pages, 2);
    assert.equal(page.page, 2);
    assert.equal(page.skip, CELEYOU_OWNED_CARD_PAGE_SIZE);
  });

  it("opens the page that contains a pinned card", () => {
    const page = resolveOwnedCardListPage({
      requestedPage: 1,
      total: CELEYOU_OWNED_CARD_PAGE_SIZE * 2 + 3,
      pinnedIndex: CELEYOU_OWNED_CARD_PAGE_SIZE,
    });
    assert.equal(page.page, 2);
    assert.equal(page.skip, CELEYOU_OWNED_CARD_PAGE_SIZE);
    assert.equal(page.pages, 3);
  });

  it("ignores a missing pin and an invalid page", () => {
    const missing = resolveOwnedCardListPage({ requestedPage: 1, total: 3, pinnedIndex: null });
    assert.equal(missing.page, 1);
    assert.equal(missing.skip, 0);
    const invalid = resolveOwnedCardListPage({ requestedPage: "nope", total: 3, pinnedIndex: -1 });
    assert.equal(invalid.page, 1);
    assert.equal(invalid.skip, 0);
  });
});
