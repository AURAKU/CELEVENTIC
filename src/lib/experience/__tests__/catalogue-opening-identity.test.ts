import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  catalogueOpeningIdentity,
  catalogueOpeningOwnsFirstTap,
} from "@/lib/experience/catalogue-opening-identity";

describe("catalogue opening identity", () => {
  it("keeps passport, kente court, and kente heritage off the shared reveal", () => {
    assert.equal(catalogueOpeningIdentity("flip-reveal", "passport-luxe"), "passport");
    assert.equal(catalogueOpeningIdentity("flip-reveal", "keynote-agenda-flip"), "shared");
    assert.equal(catalogueOpeningIdentity("pop-reveal", "kente-court"), "kente-court");
    assert.equal(catalogueOpeningIdentity("pop-reveal", "concert-night-bash"), "shared");
    assert.equal(catalogueOpeningIdentity("swipe-reveal", "kente-heritage-union"), "kente-heritage");
    assert.equal(catalogueOpeningOwnsFirstTap("floral-garden"), true);
    assert.equal(catalogueOpeningOwnsFirstTap("gilded-vows"), true);
    assert.equal(catalogueOpeningOwnsFirstTap("emerald-promise"), true);
    assert.equal(catalogueOpeningOwnsFirstTap("arch-green"), true);
    assert.equal(catalogueOpeningOwnsFirstTap("aurelia-editorial-wedding"), false);
  });
});
