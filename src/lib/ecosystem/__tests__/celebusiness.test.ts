import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildAppLauncherItems } from "../app-launcher";
import { getEcosystemProduct } from "../brand-registry";
import {
  CELEBUSINESS_DASHBOARD_PATH,
  CELEBUSINESS_MERCHANT_OPERATION,
  CELEBUSINESS_ONBOARDING_PATH,
  CELEBUSINESS_OPERATIONS_PATH,
  celebusinessCopy,
  celebusinessPlaceholdersMatch,
} from "../celebusiness";

describe("CeleBusiness vendor operations", () => {
  it("keeps English, French, and Chinese copy", () => {
    assert.equal(celebusinessPlaceholdersMatch(), true);
  });

  it("points the product at the existing vendor portal, not a second ledger", () => {
    const product = getEcosystemProduct("celebusiness");
    assert.equal(product.primaryRoute, "/dashboard/celemarket");
    assert.equal(CELEBUSINESS_DASHBOARD_PATH, "/dashboard/celebusiness");
    assert.equal(product.internalNamespace, "vendor-os");
    assert.equal(CELEBUSINESS_OPERATIONS_PATH, "/dashboard/vendor-portal");
    assert.equal(CELEBUSINESS_ONBOARDING_PATH, "/vendor/onboarding");
  });

  it("names one vendor-owned booking status write and does not collect money", () => {
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.model, "VendorBooking");
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.resultingStatus, "IN_PROGRESS");
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.existingWriter, "marketplaceBookingService.markInProgress");
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.movesMoney, false);
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.payroll, false);
    assert.equal(CELEBUSINESS_MERCHANT_OPERATION.merchantCollection, false);
    assert.equal(celebusinessCopy("merchantOperation", "en").length > 0, true);
  });

  it("opens CeleMarket from the launcher and keeps the CeleBusiness alias off the standalone grid", () => {
    const items = buildAppLauncherItems({ NODE_ENV: "development" });
    assert.equal(items.find((item) => item.id === "celebusiness"), undefined);
    const market = items.find((item) => item.id === "marketplace");
    assert.equal(market?.navigable, true);
    assert.equal(market?.href, "/celemarket");
    assert.equal(market?.label, "CeleMarket");
  });
});
