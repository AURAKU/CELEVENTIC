import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { DEFAULT_PRODUCTION_SQLITE_PATH } from "../live-charge-guard";
import { derivePaystackOperationalState, paystackOperationalLabel } from "../paystack-operational-state";

const productionHost = {
  NODE_ENV: "production",
  PORT: "3001",
  CELEVENTIC_PAYMENT_ENV: "production",
  DATABASE_URL: `file:${DEFAULT_PRODUCTION_SQLITE_PATH}`,
  NEXTAUTH_URL: "https://www.celeventic.com",
  NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
  CELEVENTIC_PRODUCTION_DATABASE_PATH: DEFAULT_PRODUCTION_SQLITE_PATH,
};

describe("Paystack operational states", () => {
  it("does not call a saved live public key checkout operational on a local copy", () => {
    const state = derivePaystackOperationalState({
      enabled: true,
      credentialsSaved: true,
      authenticationVerified: true,
      keyMode: "live",
      webhookMatchesCanonical: false,
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "file:/tmp/preview.db",
        NEXTAUTH_URL: "https://www.celeventic.com",
        NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
      },
    });
    assert.equal(state.primary, "degraded");
    assert.equal(paystackOperationalLabel(state.primary), "Degraded or unavailable");
    assert.match(state.liveCheckoutRefusal ?? "", /local copy/);
  });

  it("marks checkout operational only when live auth and this host may charge", () => {
    const state = derivePaystackOperationalState({
      enabled: true,
      credentialsSaved: true,
      decryptOk: true,
      authenticationVerified: true,
      keyMode: "live",
      webhookMatchesCanonical: true,
      env: productionHost,
    });
    assert.equal(state.primary, "checkout_operational");
    assert.equal(state.webhookVerified, true);
    assert.equal(paystackOperationalLabel(state.primary), "Checkout operational");
  });

  it("does not route internal wallet transfers through the live-charge guard", () => {
    const transfer = fs.readFileSync(
      new URL("../../../services/celewallet/transfer.service.ts", import.meta.url),
      "utf8"
    );
    const settle = fs.readFileSync(
      new URL("../../../services/celepay/settle-intent.service.ts", import.meta.url),
      "utf8"
    );
    assert.equal(transfer.includes("livePaymentNetworkRefusal"), false);
    assert.equal(settle.includes("livePaymentNetworkRefusal"), false);
  });

  it("keeps wallet-independent labels when nothing is configured", () => {
    const state = derivePaystackOperationalState({
      enabled: false,
      credentialsSaved: false,
      authenticationVerified: false,
      webhookMatchesCanonical: false,
      env: productionHost,
    });
    assert.equal(state.primary, "not_configured");
  });
});
