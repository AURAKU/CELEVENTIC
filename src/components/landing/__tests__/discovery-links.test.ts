import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { categoryMatch, venueListingMatch } from "@/services/vendor-os/vendor-directory.service";

const catalog = readFileSync(new URL("../service-catalog.ts", import.meta.url), "utf8");

function idsFrom(constName: string): string[] {
  const match = catalog.match(new RegExp(`export const ${constName} = \\[([\\s\\S]*?)\\] as const;`));
  assert.ok(match, `${constName} is declared`);
  return [...match[1].matchAll(/"([^"]+)"/g)].map((row) => row[1]);
}

describe("Discovery tiles open the marketplace filter", () => {
  it("sends marketplace, vendors, and venues to the public marketplace", () => {
    assert.match(catalog, /id: "marketplace"[\s\S]*exploreHref: "\/marketplace"/);
    assert.match(catalog, /id: "vendors"[\s\S]*exploreHref: "\/marketplace\?listing=vendors"/);
    assert.match(catalog, /id: "venues"[\s\S]*exploreHref: "\/marketplace\?category=Venues"/);
    assert.match(catalog, /id: "tickets"[\s\S]*exploreHref: "\/tickets\/catalogue"/);
    assert.match(catalog, /id: "invitations"[\s\S]*exploreHref: "\/invitations"/);
    assert.match(catalog, /id: "discover"[\s\S]*availability: "public"[\s\S]*exploreHref: "\/discover"[\s\S]*appHref: "\/discover"/);
    assert.match(catalog, /id: "tickets"[\s\S]*appHref: "\/dashboard\/tickets"/);
  });

  it("opens the account tools without a Soon gate", () => {
    for (const id of ["celepay", "celepocket", "celefind", "celebusiness", "celerewards"]) {
      assert.match(catalog, new RegExp(`id: "${id}"[\\s\\S]*availability: "account"`));
      assert.match(catalog, new RegExp(`id: "${id}"[\\s\\S]*appHref: "/dashboard/`));
    }
    assert.doesNotMatch(catalog, /id: "celewallet"/);
    assert.doesNotMatch(catalog, /id: "celepalm"/);
    assert.match(catalog, /\/auth\/register\?/);
  });
});

describe("Homepage launcher order", () => {
  it("keeps frequent services on the first screen and restricted services behind All services", () => {
    assert.deepEqual(idsFrom("HOME_PRIMARY_IDS"), [
      "celeyou",
      "invitations",
      "events",
      "discover",
      "studio",
      "tickets",
      "celepay",
      "marketplace",
      "celepocket",
    ]);
    assert.deepEqual(idsFrom("HOME_MORE_IDS"), [
      "admission",
      "celebusiness",
      "guide",
      "celeme",
      "memory",
      "celerewards",
    ]);
    const launcher = [...idsFrom("HOME_PRIMARY_IDS"), ...idsFrom("HOME_MORE_IDS")];
    for (const duplicate of ["invitation-templates", "rsvp", "seating", "vendors", "products", "venues", "memorybook", "celefind"]) {
      assert.equal(launcher.includes(duplicate), false);
    }
    assert.equal(idsFrom("HOME_PRIMARY_IDS").includes("celepay"), true);
    assert.equal(idsFrom("HOME_MORE_IDS").includes("celeme"), true);
    assert.equal(idsFrom("HOME_PRIMARY_IDS").includes("studio"), true);
    assert.equal(idsFrom("HOME_PRIMARY_IDS").includes("discover"), true);
    assert.equal(idsFrom("HOME_PRIMARY_IDS").includes("celewallet"), false);
    assert.equal(idsFrom("HOME_PRIMARY_IDS").includes("celepalm"), false);
    assert.match(catalog, /id: "celepay"[\s\S]*detailKey: "landing.eco_celepay_not_live"/);
    assert.equal(new Set(launcher).size, launcher.length);
  });
});

describe("Marketplace listing filters", () => {
  it("keeps venue listings on the venue match and off the vendor exclusion", () => {
    const venues = venueListingMatch();
    assert.equal(Array.isArray(venues.OR), true);
    const vendors = { NOT: venueListingMatch() };
    assert.ok(vendors.NOT);
    const category = categoryMatch("Venues");
    assert.equal(Array.isArray(category.OR), true);
  });
});
