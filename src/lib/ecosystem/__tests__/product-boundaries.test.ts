import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { getEcosystemProduct } from "../brand-registry";
import { buildAppLauncherItems, financialQuickActions } from "../app-launcher";
import { getEcosystemFeatureSnapshot } from "../feature-flags";
import {
  CELEPAY_CUSTOMER_PATH,
  CELEYOU_CUSTOMER_PATH,
  PRODUCT_BOUNDARIES,
  isCelePalmHistoricalPath,
  isStandaloneLauncherExclusion,
  resolveCeleYouDashboardPath,
} from "../product-boundaries";
import { CELEYOU_MARK_FOUNDER_LOCKED, CELEYOU_MARK_PATH } from "@/lib/digital-business-card/brand-lock";
import { CELEVENTIC_ICONS } from "@/lib/icons/registry";

describe("founder product architecture corrections", () => {
  it("locks the official CeleYou PNG and never substitutes a registry drawing as production", () => {
    assert.equal(CELEYOU_MARK_FOUNDER_LOCKED, true);
    assert.equal(CELEYOU_MARK_PATH, "/digital-cards/brands/celeyou-mark.png");
    assert.equal(CELEVENTIC_ICONS["contact-card"].lockedAsset, CELEYOU_MARK_PATH);
    assert.ok(existsSync(join(process.cwd(), "public/digital-cards/brands/celeyou-mark.png")));
  });

  it("keeps CelePay as the customer financial app and CeleWallet as the ledger alias", () => {
    assert.equal(PRODUCT_BOUNDARIES.celepay.ledgerNamespace, "celewallet");
    assert.equal(getEcosystemProduct("celepay").primaryRoute, CELEPAY_CUSTOMER_PATH);
    assert.equal(getEcosystemProduct("celewallet").primaryRoute, CELEPAY_CUSTOMER_PATH);
    assert.equal(isStandaloneLauncherExclusion("celewallet"), true);

    const items = buildAppLauncherItems({ NODE_ENV: "test" });
    assert.equal(items.find((item) => item.id === "celewallet"), undefined);
    assert.equal(items.find((item) => item.id === "celepay")?.href, CELEPAY_CUSTOMER_PATH);

    const actions = financialQuickActions(getEcosystemFeatureSnapshot({ NODE_ENV: "test" }));
    assert.equal(actions.find((action) => action.id === "scan")?.label, "Scan & Pay");
    assert.equal(actions.find((action) => action.id === "pay")?.label, "Send");
    assert.equal(actions.find((action) => action.id === "wallet")?.label, "Add money");
    assert.equal(actions.find((action) => action.id === "wallet")?.href, "/dashboard/celepay?action=add");
  });

  it("maps CeleID onto CeleYou without moving CelePalm or claiming government identity", () => {
    assert.equal(PRODUCT_BOUNDARIES.celeyou.governmentCredential, false);
    assert.equal(getEcosystemProduct("celeid").displayName, "CeleID");
    assert.match(getEcosystemProduct("celeid").description, /not a government identity credential/i);
    assert.match(getEcosystemProduct("celeyou").description, /not a government identity credential/i);
    assert.equal(resolveCeleYouDashboardPath("/dashboard/celeid"), CELEYOU_CUSTOMER_PATH);
    assert.equal(
      resolveCeleYouDashboardPath("/dashboard/celeid?from=legacy"),
      `${CELEYOU_CUSTOMER_PATH}?from=legacy`
    );
    assert.equal(resolveCeleYouDashboardPath("/dashboard/celeid/celepalm"), "/dashboard/celeid/celepalm");
    assert.equal(isCelePalmHistoricalPath("/dashboard/celeid/celepalm"), true);
    assert.equal(isCelePalmHistoricalPath("/dashboard/celeid"), false);
    assert.equal(isStandaloneLauncherExclusion("celeid"), true);
    assert.equal(buildAppLauncherItems({ NODE_ENV: "test" }).find((item) => item.id === "celeid"), undefined);
    assert.equal(
      buildAppLauncherItems({ NODE_ENV: "test" }).find((item) => item.id === "celepalm")?.href,
      "/dashboard/celeid/celepalm"
    );
  });

  it("consolidates Marketplace and CeleBusiness into CeleMarket without merging ledgers", () => {
    assert.equal(PRODUCT_BOUNDARIES.celemarket.customerPath, "/celemarket");
    assert.equal(PRODUCT_BOUNDARIES.celepay.ledgerNamespace, "celewallet");
    assert.ok(PRODUCT_BOUNDARIES.celemarket.doesNotOwn.includes("celepay_ledger"));
    assert.ok(PRODUCT_BOUNDARIES.celemarket.doesNotOwn.includes("celeyou_hardware_engine"));
    assert.equal(isStandaloneLauncherExclusion("celebusiness"), true);
    assert.equal(buildAppLauncherItems({ NODE_ENV: "test" }).find((item) => item.id === "marketplace")?.href, "/celemarket");
  });

  it("keeps CeleMe, CelePocket, CeleFind, and CelePalm as distinct products", () => {
    assert.equal(PRODUCT_BOUNDARIES.celeme.role, "messenger");
    assert.equal(PRODUCT_BOUNDARIES.celepocket.role, "personal_intelligence");
    assert.equal(PRODUCT_BOUNDARIES.celefind.role, "finding");
    assert.equal(PRODUCT_BOUNDARIES.celepalm.role, "biometric");
    assert.equal(PRODUCT_BOUNDARIES.celepalm.parent, "celeyou");
    assert.equal(getEcosystemProduct("celeme").primaryRoute, "/dashboard/messages");
    assert.equal(getEcosystemProduct("celeai").primaryRoute, "/dashboard/celepocket");
  });
});
