import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("Public guest dock", () => {
  it("opens CelePay from the dock and keeps Discover with the homepage apps", () => {
    const dock = readFileSync(new URL("../home-dock.tsx", import.meta.url), "utf8");
    assert.match(dock, /landing\.home_dock_celepay/);
    assert.match(dock, /\/dashboard\/celepay/);
    assert.doesNotMatch(dock, /href: "\/discover"/);
    assert.doesNotMatch(dock, /landing\.home_dock_discover/);

    const catalog = readFileSync(new URL("../service-catalog.ts", import.meta.url), "utf8");
    assert.match(catalog, /"discover"/);
    assert.match(catalog, /exploreHref: "\/discover"/);
  });
});
