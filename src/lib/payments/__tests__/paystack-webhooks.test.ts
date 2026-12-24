import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import {
  canonicalPaystackWebhookUrl,
  describePaystackWebhookUrl,
  PAYSTACK_INBOUND_WEBHOOK_PATH,
} from "../paystack-webhooks";

describe("Paystack inbound webhook URLs", () => {
  it("canonicalizes to https www payments webhook without a query string", () => {
    assert.equal(
      canonicalPaystackWebhookUrl(),
      "https://www.celeventic.com/api/payments/webhook"
    );
    assert.equal(PAYSTACK_INBOUND_WEBHOOK_PATH, "/api/payments/webhook");
  });

  it("rejects the apex host and the missing historic path as dashboard URLs", () => {
    const apex = describePaystackWebhookUrl("https://celeventic.com/api/webhooks/paystack");
    assert.equal(apex.matchesCanonical, false);
    assert.match(apex.issue ?? "", /Apex|www/);

    const missing = describePaystackWebhookUrl("https://www.celeventic.com/api/webhooks/paystack");
    assert.equal(missing.canonical, "https://www.celeventic.com/api/payments/webhook");
    assert.equal(missing.alias.endsWith("/api/webhooks/paystack"), true);
  });

  it("accepts the canonical inbound URL", () => {
    const described = describePaystackWebhookUrl("https://www.celeventic.com/api/payments/webhook");
    assert.equal(described.matchesCanonical, true);
    assert.equal(described.issue, null);
  });

  it("implements the historic path as a POST handler, not a redirect", () => {
    const alias = fs.readFileSync(
      new URL("../../../app/api/webhooks/paystack/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(alias, /handlePaymentWebhook/);
    assert.equal(alias.includes("NextResponse.redirect"), false);
    assert.equal(alias.includes("permanentRedirect"), false);
  });
});
