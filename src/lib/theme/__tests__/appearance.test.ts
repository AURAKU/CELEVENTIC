import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAppearancePreference, resolveAppearance } from "../appearance";

describe("appearance preference", () => {
  it("accepts only system, light, and dark", () => {
    assert.equal(isAppearancePreference("system"), true);
    assert.equal(isAppearancePreference("light"), true);
    assert.equal(isAppearancePreference("dark"), true);
    assert.equal(isAppearancePreference("neon"), false);
  });

  it("resolves system from the OS and honors explicit choices", () => {
    assert.equal(resolveAppearance("system", true), "dark");
    assert.equal(resolveAppearance("system", false), "light");
    assert.equal(resolveAppearance("light", true), "light");
    assert.equal(resolveAppearance("dark", false), "dark");
  });
});
