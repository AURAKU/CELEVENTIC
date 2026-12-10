import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { celerewardsCopy, celerewardsPlaceholdersMatch } from "../celerewards";

describe("CeleRewards funding gate", () => {
  it("keeps English, French, and Chinese copy", () => {
    assert.equal(celerewardsPlaceholdersMatch(), true);
  });

  it("does not describe a stored points balance", () => {
    assert.match(celerewardsCopy("intro", "en"), /No points balance is stored yet/);
    assert.match(celerewardsCopy("gated", "en"), /not cash/);
  });
});
