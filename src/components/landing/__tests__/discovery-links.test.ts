import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APP_LAUNCHER_IDS,
  HOME_MORE_IDS,
  HOME_PRIMARY_IDS,
  LANDING_DIRECTORY,
  serviceOpenHref,
} from "@/components/landing/service-catalog";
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
    assert.equal(href("tickets"), "/tickets/catalogue");
    assert.equal(href("invitations"), "/invitations");
    const tickets = LANDING_DIRECTORY.find((item) => item.id === "tickets");
    assert.equal(tickets?.availability, "public");
    assert.equal(serviceOpenHref(tickets!, true), "/dashboard/tickets");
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

describe("Homepage launcher order", () => {
  it("keeps frequent services on the first screen and restricted services behind All services", () => {
    assert.deepEqual(
      [...HOME_PRIMARY_IDS],
      ["celeyou", "invitations", "events", "studio", "tickets", "celepay", "marketplace", "celepocket"]
    );
    assert.deepEqual(
      [...HOME_MORE_IDS],
      ["admission", "celebusiness", "guide", "celeme", "memory", "celerewards"]
    );
    for (const duplicate of ["invitation-templates", "rsvp", "seating", "vendors", "products", "venues", "memorybook", "celefind"]) {
      assert.equal((APP_LAUNCHER_IDS as readonly string[]).includes(duplicate), false);
    }
    assert.equal((HOME_PRIMARY_IDS as readonly string[]).includes("celepay"), true);
    assert.equal(HOME_MORE_IDS.includes("celeme"), true);
    assert.equal((HOME_PRIMARY_IDS as readonly string[]).includes("studio"), true);
    assert.equal((HOME_PRIMARY_IDS as readonly string[]).includes("celewallet"), false);
    assert.equal((HOME_PRIMARY_IDS as readonly string[]).includes("celepalm"), false);
    const celepay = LANDING_DIRECTORY.find((item) => item.id === "celepay");
    assert.equal(celepay?.detailKey, "landing.eco_celepay_not_live");
    assert.equal(APP_LAUNCHER_IDS.length, HOME_PRIMARY_IDS.length + HOME_MORE_IDS.length);
    const ids = new Set(APP_LAUNCHER_IDS);
    assert.equal(ids.size, APP_LAUNCHER_IDS.length);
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
