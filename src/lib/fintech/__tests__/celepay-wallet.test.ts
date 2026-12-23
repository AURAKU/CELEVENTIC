import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ECOSYSTEM_FEATURE_DEFINITIONS } from "@/lib/ecosystem/feature-flags";
import {
  CELEPAY_CANONICAL_DASHBOARD_PATH,
  CELEPAY_COPY,
  CELEPAY_GATED_CAPABILITIES,
  CELEPAY_INTEGRATIONS,
  CELEPAY_LIVE_MONEY_FLAGS,
  CELEPAY_PRODUCT_ID,
  CELEPAY_PRODUCT_NAME,
  CELEPAY_SANDBOX_FLAGS,
  CELEWALLET_LEGACY_DASHBOARD_PATH,
  CELEWALLET_LEGACY_PRODUCT_ID,
  celepayApiProduct,
  celepayCopy,
  isLegacyCeleWalletName,
  resolveCelePayDashboardPath,
  resolveCelePayDisplayName,
  resolveCelePayProductId,
} from "../celepay-wallet";

function placeholders(value: string) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(",");
}

describe("CelePay wallet identity", () => {
  it("keeps en, fr, and zh copy with the same placeholders", () => {
    for (const key of Object.keys(CELEPAY_COPY) as Array<keyof typeof CELEPAY_COPY>) {
      const row = CELEPAY_COPY[key];
      assert.ok(row.en.trim().length > 0, key);
      assert.equal(placeholders(row.fr), placeholders(row.en), key);
      assert.equal(placeholders(row.zh), placeholders(row.en), key);
    }
    assert.equal(
      celepayCopy("walletProductLabel", "fr-FR", { product: CELEPAY_PRODUCT_NAME }),
      CELEPAY_COPY.walletProductLabel.fr.replace("{product}", CELEPAY_PRODUCT_NAME)
    );
    assert.equal(
      celepayCopy("walletProductLabel", "zh-CN", { product: CELEPAY_PRODUCT_NAME }),
      "CelePay 钱包"
    );
    assert.equal(
      celepayCopy("personalWallet", "en", { name: "Ama", product: CELEPAY_PRODUCT_NAME }),
      "Ama · CelePay wallet"
    );
  });

  it("resolves a legacy CeleWallet name into CelePay and leaves other products alone", () => {
    for (const legacy of [
      "CeleWallet",
      "celewallet",
      "cele-wallet",
      "cele_wallet",
      "Cele Wallet",
      "  CeleWallet  ",
    ]) {
      assert.equal(isLegacyCeleWalletName(legacy), true, legacy);
      assert.equal(resolveCelePayDisplayName(legacy), CELEPAY_PRODUCT_NAME, legacy);
      assert.equal(resolveCelePayProductId(legacy), CELEPAY_PRODUCT_ID, legacy);
    }
    assert.equal(resolveCelePayDisplayName("CelePay"), CELEPAY_PRODUCT_NAME);
    assert.equal(resolveCelePayDisplayName("celepay"), CELEPAY_PRODUCT_NAME);
    assert.equal(resolveCelePayDisplayName(""), CELEPAY_PRODUCT_NAME);
    assert.equal(resolveCelePayDisplayName(null), CELEPAY_PRODUCT_NAME);
    assert.equal(resolveCelePayProductId(CELEWALLET_LEGACY_PRODUCT_ID), CELEPAY_PRODUCT_ID);
    assert.equal(resolveCelePayDisplayName("CeleYou"), "CeleYou");
    assert.equal(resolveCelePayDisplayName("CelePocket"), "CelePocket");
    assert.equal(resolveCelePayDisplayName("CeleMe"), "CeleMe");
    assert.equal(resolveCelePayDisplayName("CeleBusiness"), "CeleBusiness");
    assert.equal(resolveCelePayProductId("celeai"), "celeai");
    assert.equal(isLegacyCeleWalletName("CelePay"), false);
    assert.equal(isLegacyCeleWalletName("wallet"), false);
  });

  it("aliases the legacy CeleWallet dashboard onto the CelePay dashboard", () => {
    assert.equal(
      resolveCelePayDashboardPath(CELEWALLET_LEGACY_DASHBOARD_PATH),
      CELEPAY_CANONICAL_DASHBOARD_PATH
    );
    assert.equal(
      resolveCelePayDashboardPath("/dashboard/celewallet/"),
      CELEPAY_CANONICAL_DASHBOARD_PATH
    );
    assert.equal(
      resolveCelePayDashboardPath("/dashboard/celewallet?action=receive"),
      "/dashboard/celepay?action=receive"
    );
    assert.equal(
      resolveCelePayDashboardPath("/dashboard/celewallet", { action: "receive" }),
      "/dashboard/celepay?action=receive"
    );
    assert.equal(
      resolveCelePayDashboardPath("/dashboard/celewallet?tab=history#pin", { action: "receive" }),
      "/dashboard/celepay?tab=history&action=receive#pin"
    );
    assert.equal(
      resolveCelePayDashboardPath(CELEPAY_CANONICAL_DASHBOARD_PATH),
      CELEPAY_CANONICAL_DASHBOARD_PATH
    );
    assert.equal(resolveCelePayDashboardPath("/dashboard/celeyou"), "/dashboard/celeyou");
    assert.equal(resolveCelePayDashboardPath("/dashboard/celepocket"), "/dashboard/celepocket");
    assert.equal(resolveCelePayDashboardPath("/admin/celewallet"), "/admin/celewallet");
    assert.equal(resolveCelePayDashboardPath("/api/v2/celewallet/summary"), "/api/v2/celewallet/summary");
  });

  it("names the wallet inside CelePay without a second balance or a live rail", () => {
    const product = celepayApiProduct("en");
    assert.equal(product.name, CELEPAY_PRODUCT_NAME);
    assert.equal(product.feature, "wallet");
    assert.equal(product.featureLabel, "CelePay wallet");
    assert.equal(product.legacyProductId, CELEWALLET_LEGACY_PRODUCT_ID);
    assert.equal(product.legacyRoute, CELEWALLET_LEGACY_DASHBOARD_PATH);
    assert.equal(product.canonicalRoute, CELEPAY_CANONICAL_DASHBOARD_PATH);
    assert.equal(product.liveMoney, "gated");
    assert.equal("balance" in product, false);
    assert.equal("amount" in product, false);

    const required = [
      "kyc",
      "kyb",
      "aml",
      "cards",
      "cross_border",
      "savings",
      "investments",
      "insurance",
      "credit",
      "pos",
      "mobile_money",
      "bank_rails",
    ];
    for (const id of required) {
      const capability = CELEPAY_GATED_CAPABILITIES.find((item) => item.id === id);
      assert.ok(capability, id);
      assert.equal(capability?.status, "gated");
    }

    for (const integration of CELEPAY_INTEGRATIONS) {
      assert.equal(integration.movesMoney, false, integration.id);
      assert.notEqual(integration.status, "live");
    }

    for (const flag of [...CELEPAY_LIVE_MONEY_FLAGS, ...CELEPAY_SANDBOX_FLAGS]) {
      const definition = ECOSYSTEM_FEATURE_DEFINITIONS[flag.key];
      assert.equal(definition.envVar, flag.envVar, flag.key);
      assert.equal(definition.defaultEnabled, false, flag.key);
      assert.equal(flag.defaultEnabled, false, flag.key);
    }
    for (const flag of CELEPAY_LIVE_MONEY_FLAGS) {
      assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS[flag.key].regulatedFinancialGate, true, flag.key);
    }
  });
});
