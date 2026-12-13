import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { celePocketListWindow } from "../list-window";

describe("CelePocket list window", () => {
  it("keeps an empty collection on the first page", () => {
    const window = celePocketListWindow(4, 40, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.take, 40);
  });

  it("clamps a page past the end and caps the page size", () => {
    const window = celePocketListWindow(99, 80, 41);
    assert.equal(window.take, 50);
    assert.equal(window.pages, 1);
    assert.equal(window.page, 1);
    assert.equal(window.skip, 0);
    const last = celePocketListWindow(9, 30, 31);
    assert.equal(last.pages, 2);
    assert.equal(last.page, 2);
    assert.equal(last.skip, 30);
  });
});
