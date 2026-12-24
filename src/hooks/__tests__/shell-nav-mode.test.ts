import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cycleShellNavMode, parseShellNavMode } from "../use-shell-nav-mode";

describe("shell navigation mode", () => {
  it("cycles expanded, compact, then hidden", () => {
    assert.equal(cycleShellNavMode("expanded"), "compact");
    assert.equal(cycleShellNavMode("compact"), "hidden");
    assert.equal(cycleShellNavMode("hidden"), "expanded");
  });

  it("rejects unknown stored values", () => {
    assert.equal(parseShellNavMode("wide"), "expanded");
    assert.equal(parseShellNavMode("compact"), "compact");
  });
});
