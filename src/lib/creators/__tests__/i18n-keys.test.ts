import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_TRANSLATIONS } from "@/lib/i18n/default-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

const REQUIRED_KEYS = [
  "creators.tagline",
  "creators.nav",
  "creators.onboard_title",
  "creators.earnings_title",
  "creators.payouts_unavailable",
  "creators.license_free",
  "creators.license_premium",
  "creators.submit_for_review",
  "creators.use_template",
  "creators.split_policy",
  "creators.split_explain_gross_net",
  "creators.registration_free",
  "creators.pricing_title",
  "creators.calculator_title",
  "creators.calculator_net",
  "creators.ip_owner_copy",
  "creators.price_future_only",
  "creators.promotions_not_live",
  "creators.celepocket_recs_not_live",
  "creators.license_exclusive",
  "creators.admin_default_not_law",
  "creators.revenue_separate",
  "guide_article.celeventic_creators_summary",
  "sellers.earnings_title",
  "sellers.category_creator_template",
  "sellers.admin_policies",
  "dashboard.nav_seller_earnings",
];

test("creator i18n keys exist in EN/FR seeds and ZH catalog", () => {
  const extra = readFileSync("src/lib/i18n/extra-translations.ts", "utf8");
  for (const key of REQUIRED_KEYS) {
    const [namespace, name] = key.split(".");
    assert.match(extra, new RegExp(`namespace: "${namespace}", key: "${name}"`));
    const row = DEFAULT_TRANSLATIONS.find((item) => item.namespace === namespace && item.key === name);
    assert.ok(row, `missing EN/FR seed ${key}`);
    assert.ok(ZH_MESSAGES[key] && ZH_MESSAGES[key]!.trim().length > 0, `missing zh ${key}`);
  }
});
