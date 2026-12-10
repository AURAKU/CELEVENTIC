import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { celerewardsCopy, celerewardsPlaceholdersMatch } from "../celerewards";

describe("CeleRewards funding gate", () => {
  it("keeps English, French, and Chinese copy", () => {
    assert.equal(celerewardsPlaceholdersMatch(), true);
  });

  it("opens points at zero and keeps them separate from cash", () => {
    assert.match(celerewardsCopy("intro", "en"), /opens at zero/);
    assert.match(celerewardsCopy("gated", "en"), /not cash/);
    assert.match(celerewardsCopy("gated", "en"), /does not move GHS/);
  });
});
