import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getEcosystemProduct } from "../brand-registry";
import { CELEBUSINESS_OPERATIONS_PATH } from "../celebusiness";
import { CELEFIND_DASHBOARD_PATH } from "../celefind";
import { CELEREWARDS_DASHBOARD_PATH } from "../celerewards";
import { CELEPAY_CANONICAL_DASHBOARD_PATH } from "@/lib/fintech/celepay-wallet";
import { CELEPASS_DASHBOARD_PATH, CELEPASS_PRODUCT_ID } from "../celepass";
import { LANDING_DIRECTORY } from "@/components/landing/service-catalog";

describe("Committed product surfaces stay in place", () => {
  it("keeps CeleBusiness, CeleFind, CeleRewards, and CelePay on their committed routes", () => {
    assert.equal(getEcosystemProduct("celebusiness").primaryRoute, "/dashboard/celebusiness");
    assert.equal(CELEBUSINESS_OPERATIONS_PATH, "/dashboard/vendor-portal");
    assert.equal(getEcosystemProduct("celefind").primaryRoute, CELEFIND_DASHBOARD_PATH);
    assert.equal(getEcosystemProduct("celerewards").primaryRoute, CELEREWARDS_DASHBOARD_PATH);
    assert.equal(getEcosystemProduct("celepay").primaryRoute, CELEPAY_CANONICAL_DASHBOARD_PATH);
    assert.equal(getEcosystemProduct("celeai").primaryRoute, "/dashboard/celepocket");
    assert.equal(getEcosystemProduct("celepass").id, CELEPASS_PRODUCT_ID);
    assert.equal(getEcosystemProduct("celepass").primaryRoute, CELEPASS_DASHBOARD_PATH);
    assert.equal(CELEPASS_DASHBOARD_PATH, "/dashboard/tickets");
  });

  it("keeps CeleWallet and CelePalm off the public upcoming directory", () => {
    const ids = LANDING_DIRECTORY.map((item) => item.id);
    assert.equal(ids.includes("celewallet"), false);
    assert.equal(ids.includes("celepalm"), false);
    assert.equal(ids.includes("celepay"), true);
    assert.equal(ids.includes("celepocket"), true);
  });
});
