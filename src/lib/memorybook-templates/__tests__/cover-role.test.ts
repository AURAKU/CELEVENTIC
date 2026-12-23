import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { coverRoleBlock } from "../cover-role";
import type { Block } from "../types";

describe("memorybook cover role fallback", () => {
  it("uses named cover roles when they are present", () => {
    const blocks: Block[] = [
      { id: "k", type: "heading", role: "kicker", content: "In remembrance" },
      { id: "t", type: "heading", role: "title", content: "Nana Yaa" },
      { id: "s", type: "text", role: "subtitle", content: "A life remembered" },
    ];
    assert.equal(coverRoleBlock(blocks, "title")?.content, "Nana Yaa");
    assert.equal(coverRoleBlock(blocks, "subtitle")?.content, "A life remembered");
    assert.equal(coverRoleBlock(blocks, "kicker")?.content, "In remembrance");
  });

  it("reads untitled heading and paragraph covers that have no roles", () => {
    const blocks: Block[] = [
      { id: "h", type: "heading", content: "Nana Yaa" },
      { id: "p", type: "text", content: "Remembrance pages for founder acceptance." },
    ];
    assert.equal(coverRoleBlock(blocks, "title")?.content, "Nana Yaa");
    assert.equal(coverRoleBlock(blocks, "subtitle")?.content, "Remembrance pages for founder acceptance.");
    assert.equal(coverRoleBlock(blocks, "kicker"), undefined);
  });
});
