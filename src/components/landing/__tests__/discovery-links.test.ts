import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LANDING_DIRECTORY, serviceOpenHref } from "@/components/landing/service-catalog";
import { categoryMatch, venueListingMatch } from "@/services/vendor-os/vendor-directory.service";

describe("Discovery tiles open the marketplace filter", () => {
  it("sends marketplace, vendors, and venues to the public marketplace", () => {
    const href = (id: string) => {
      const service = LANDING_DIRECTORY.find((item) => item.id === id);
      assert.ok(service);
      return serviceOpenHref(service, false);
    };
    assert.equal(href("marketplace"), "/marketplace");
    assert.equal(href("vendors"), "/marketplace?listing=vendors");
    assert.equal(href("venues"), "/marketplace?category=Venues");
  });

  it("opens the account tools without a Soon gate", () => {
    for (const id of ["celepay", "celepocket", "celefind", "celebusiness", "celerewards"]) {
      const service = LANDING_DIRECTORY.find((item) => item.id === id);
      assert.ok(service);
      assert.equal(service.availability, "account");
      assert.equal(serviceOpenHref(service, false)?.startsWith("/auth/register?"), true);
      assert.match(serviceOpenHref(service, true) ?? "", /^\/dashboard\//);
    }
    const ids = LANDING_DIRECTORY.map((item) => item.id);
    assert.equal(ids.includes("celewallet"), false);
    assert.equal(ids.includes("celepalm"), false);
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
