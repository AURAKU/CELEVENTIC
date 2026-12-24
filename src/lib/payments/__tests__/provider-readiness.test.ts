import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_PRODUCTION_SQLITE_PATH } from "../live-charge-guard";
import { paymentProviderReadiness } from "../provider-readiness";

const productionHost = {
  NODE_ENV: "production",
  PORT: "3001",
  CELEVENTIC_PAYMENT_ENV: "production",
  DATABASE_URL: `file:${DEFAULT_PRODUCTION_SQLITE_PATH}`,
  NEXTAUTH_URL: "https://www.celeventic.com",
  NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
  CELEVENTIC_PRODUCTION_DATABASE_PATH: DEFAULT_PRODUCTION_SQLITE_PATH,
};

describe("paymentProviderReadiness", () => {
  it("does not treat a saved secret as live checkout on a local copy", () => {
    const readiness = paymentProviderReadiness({
      enabled: true,
      credentialsSaved: true,
      lastTestStatus: "ok",
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "file:/tmp/preview.db",
        NEXTAUTH_URL: "https://www.celeventic.com",
        NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
      },
    });
    assert.equal(readiness.credentialsSaved, true);
    assert.equal(readiness.enabled, true);
    assert.equal(readiness.connectionVerified, true);
    assert.equal(readiness.liveTransactionsAuthorized, false);
    assert.equal(readiness.availableForCheckout, false);
  });

  it("authorizes live checkout on the public production sqlite book", () => {
    const readiness = paymentProviderReadiness({
      enabled: true,
      credentialsSaved: true,
      lastTestStatus: "ok",
      env: productionHost,
    });
    assert.equal(readiness.availableForCheckout, true);
    assert.equal(readiness.liveTransactionsAuthorized, true);
  });

  it("stays unavailable when the provider is disabled", () => {
    const readiness = paymentProviderReadiness({
      enabled: false,
      credentialsSaved: true,
      env: productionHost,
    });
    assert.equal(readiness.liveTransactionsAuthorized, true);
    assert.equal(readiness.availableForCheckout, false);
  });
});
