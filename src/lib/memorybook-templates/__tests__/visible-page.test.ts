import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampReaderIndex, visiblePages } from "@/lib/memorybook-templates/visible-page";
import type { MemoryPage } from "@/lib/memorybook-templates/types";

function leaf(id: string, marker: string, sortOrder: number): MemoryPage {
  return {
    id,
    sortOrder,
    pageType: "CUSTOM",
    layoutJson: {},
    chapterId: null,
    blocksJson: [{ id: `${id}-body`, type: "text", content: marker }],
  };
}

function shownText(pages: MemoryPage[], index: number): string {
  const at = clampReaderIndex(pages.length, index);
  return visiblePages(pages, at, false)
    .flatMap((page) => page.blocksJson.map((block) => block.content ?? ""))
    .join("");
}

describe("memorybook page-by-page reader", () => {
  const pages = [leaf("p1", "m-a", 0), leaf("p2", "m-b", 1), leaf("p3", "m-c", 2)];

  it("shows only the current page and clamps an index past either end", () => {
    assert.equal(visiblePages(pages, 1, false).length, 1);
    assert.equal(shownText(pages, 1), "m-b");
    assert.equal(shownText(pages, 1).includes("m-a"), false);
    assert.equal(shownText(pages, 1).includes("m-c"), false);

    assert.equal(shownText(pages, 0).includes("m-b"), false);
    assert.equal(shownText(pages, 0).includes("m-c"), false);
    assert.equal(shownText(pages, 2).includes("m-a"), false);
    assert.equal(shownText(pages, 2).includes("m-b"), false);

    assert.equal(clampReaderIndex(pages.length, -4), 0);
    assert.equal(clampReaderIndex(pages.length, 9), 2);
    assert.equal(shownText(pages, -4), shownText(pages, 0));
    assert.equal(shownText(pages, 9), shownText(pages, 2));
    assert.equal(visiblePages(pages, clampReaderIndex(pages.length, 9), false).length, 1);
  });
});
