import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { messageListWindow } from "../message.service";

describe("CeleMe media gallery window", () => {
  it("keeps an empty conversation on the first page", () => {
    const window = messageListWindow(3, 24, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.hasMore, false);
  });

  it("clamps a page past the end", () => {
    const window = messageListWindow(9, 24, 25);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 24);
    assert.equal(window.hasMore, false);
    const first = messageListWindow(1, 24, 25);
    assert.equal(first.hasMore, true);
  });
});
