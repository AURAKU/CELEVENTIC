import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DISCOVER_CATALOG, YOU_HUB_LINKS } from "../shell-catalog";
import { INTELLIGENT_HOME_QUICK_ACTIONS } from "../intelligent-home";

describe("UX-1F existing product integration catalogs", () => {
  it("Discover includes EventOS surfaces without inventing new backends", () => {
    const ids = DISCOVER_CATALOG.map((t) => t.id);
    for (const required of [
      "events",
      "invitations",
      "tickets",
      "rsvp",
      "admission",
      "studio",
      "marketplace",
      "memory",
      "workspace",
    ]) {
      assert.ok(ids.includes(required as (typeof ids)[number]), `missing ${required}`);
    }
    for (const tile of DISCOVER_CATALOG) {
      assert.ok(tile.webPath.startsWith("/") || tile.webPath.startsWith("http"));
      assert.ok(!tile.webPath.includes("placeholder"));
    }
  });

  it("You hub links CeleYou, CelePay, CeleMe, CelePocket, and privacy", () => {
    const ids = YOU_HUB_LINKS.map((t) => t.id);
    assert.ok(ids.includes("celeyou"));
    assert.ok(ids.includes("celepay"));
    assert.equal((ids as readonly string[]).includes("celewallet"), false);
    assert.ok(ids.includes("celeme"));
    assert.ok(ids.includes("celepocket"));
    assert.ok(ids.includes("privacy"));
  });

  it("Intelligent Home can pin Memory Vault and RSVP", () => {
    const ids = INTELLIGENT_HOME_QUICK_ACTIONS.map((a) => a.id);
    assert.ok(ids.includes("memory"));
    assert.ok(ids.includes("rsvp-guests"));
    assert.ok(ids.includes("workspace"));
  });
});
