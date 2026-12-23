import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("CeleMe media permissions policy", () => {
  it("allows same-origin camera and microphone for voice notes and later calls", () => {
    const src = readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
    assert.match(src, /camera=\(self\), microphone=\(self\)/);
    assert.equal(src.includes("microphone=()"), false);
    assert.match(src, /payment=\(\)/);
  });
});
