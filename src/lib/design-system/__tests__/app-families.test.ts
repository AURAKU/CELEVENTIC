import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { APP_FAMILIES } from "../app-families";

describe("application family registry", () => {
  it("keeps identity, finance, and intelligence on authoritative routes", () => {
    assert.equal(APP_FAMILIES.identity.links[0]?.href, "/dashboard/celeid");
    assert.equal(APP_FAMILIES.finance.links[0]?.href, "/dashboard/celepay");
    assert.equal(APP_FAMILIES.intelligence.links[0]?.href, "/dashboard/celepocket");
    assert.ok(APP_FAMILIES.events.links.some((link) => link.href === "/dashboard/tickets"));
    assert.ok(APP_FAMILIES.memories.links.some((link) => link.href === "/studio/memorybook"));
  });
});
