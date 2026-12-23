import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isEcosystemFeatureEnabled,
  isUnifiedConsumerShellEnabled,
} from "../feature-flags";
import { buildAppLauncherItems, financialQuickActions } from "../app-launcher";
import { getEcosystemFeatureSnapshot } from "../feature-flags";

describe("UX-1C unified navigation flag safety", () => {
  it("defaults ON in development when unset", () => {
    assert.equal(
      isUnifiedConsumerShellEnabled({ NODE_ENV: "development" }),
      true
    );
  });

  it("defaults OFF in production when unset", () => {
    assert.equal(
      isUnifiedConsumerShellEnabled({ NODE_ENV: "production" }),
      false
    );
  });

  it("honours runtime ECOSYSTEM_UNIFIED_NAV for staging without NEXT_PUBLIC", () => {
    assert.equal(
      isUnifiedConsumerShellEnabled({
        NODE_ENV: "production",
        ECOSYSTEM_UNIFIED_NAV: "true",
      }),
      true
    );
    assert.equal(
      isUnifiedConsumerShellEnabled({
        NODE_ENV: "production",
        ECOSYSTEM_UNIFIED_NAV: "false",
        NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV: "true",
      }),
      true
    );
  });

  it("never auto-enables live wallet without regulatory clearance", () => {
    assert.equal(
      isEcosystemFeatureEnabled("liveWallet", {
        ECOSYSTEM_LIVE_WALLET_ENABLED: "true",
        NODE_ENV: "development",
      }),
      false
    );
  });
});

describe("UX-1C application launcher honesty", () => {
  it("includes CeleYou, CeleMe, Events and opens gated CelePay/CelePocket honesty routes", () => {
    const items = buildAppLauncherItems({ NODE_ENV: "test" });
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    assert.ok(byId.celeyou?.navigable);
    assert.ok(byId.celeme?.navigable);
    assert.ok(byId.events?.navigable);
    // CelePay opens readiness page — never dead tile or fake merchant product
    assert.equal(byId.celepay?.navigable, true);
    assert.equal(byId.celepay?.href, "/dashboard/celepay");
    assert.equal(byId.celeai?.label, "CelePocket");
    assert.equal(byId.celeai?.navigable, true);
    assert.equal(byId.celeai?.href, "/dashboard/celepocket");
  });

  it("exposes Scan always and Receive only when sandbox wallet on", () => {
    const off = financialQuickActions(getEcosystemFeatureSnapshot({ NODE_ENV: "test" }));
    assert.equal(off.find((a) => a.id === "scan")?.enabled, true);
    assert.equal(off.find((a) => a.id === "receive")?.enabled, false);

    const on = financialQuickActions(
      getEcosystemFeatureSnapshot({
        NODE_ENV: "test",
        NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET: "true",
      })
    );
    assert.equal(on.find((a) => a.id === "receive")?.enabled, true);
  });
});
