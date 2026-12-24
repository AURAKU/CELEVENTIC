import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";

const production = {
  CELEVENTIC_PAYMENT_ENV: "production",
  DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
  NEXTAUTH_URL: "https://www.celeventic.com",
  NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
};

function guardEnv(overrides: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const next: NodeJS.ProcessEnv = { NODE_ENV: "test" };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) next[key] = value;
  }
  return next;
}

describe("live payment network guard", () => {
  it("refuses tests even when an allow flag and a production class are set", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          ...production,
          NODE_TEST_CONTEXT: "1",
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
        })
      ) ?? "",
      /Automated tests/
    );
  });

  it("refuses sandbox, integration, local files, and local URLs without an override", () => {
    assert.match(livePaymentNetworkRefusal(guardEnv({ ...production, CELEVENTIC_PAYMENT_ENV: "sandbox" })) ?? "", /sandbox/);
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
          DATABASE_URL: "file:/tmp/shop-moq.db",
          NEXTAUTH_URL: "https://www.celeventic.com",
        })
      ) ?? "",
      /local copy/
    );
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
          CELEVENTIC_PAYMENT_ENV: "production",
          DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
          NEXTAUTH_URL: "http://127.0.0.1:3025",
        })
      ) ?? "",
      /local app URL/
    );
  });

  it("allows an explicit production class on the public host", () => {
    assert.equal(livePaymentNetworkRefusal(guardEnv(production)), null);
  });

  it("still allows the current public production host before the class is set", () => {
    const { CELEVENTIC_PAYMENT_ENV: _ignored, ...legacy } = production;
    assert.equal(livePaymentNetworkRefusal(guardEnv(legacy)), null);
  });

  it("allows the live sqlite production book on the public host", () => {
    assert.equal(
      livePaymentNetworkRefusal(
        guardEnv({
          NODE_ENV: "production",
          DATABASE_URL: "file:/var/lib/celeventic/production.db",
          NEXTAUTH_URL: "https://www.celeventic.com",
          NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
        })
      ),
      null
    );
  });

  it("still refuses ephemeral sqlite even on the public origin", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          NODE_ENV: "production",
          CELEVENTIC_PAYMENT_ENV: "production",
          DATABASE_URL: "file:/tmp/celeventic-preview.db",
          NEXTAUTH_URL: "https://www.celeventic.com",
          NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
        })
      ) ?? "",
      /local copy/
    );
  });

  it("refuses a durable sqlite that is not the production book", () => {
    assert.match(
      livePaymentNetworkRefusal(
        guardEnv({
          NODE_ENV: "production",
          CELEVENTIC_PAYMENT_ENV: "production",
          DATABASE_URL: "file:/var/lib/celeventic/preview.db",
          NEXTAUTH_URL: "https://www.celeventic.com",
          NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
        })
      ) ?? "",
      /local copy/
    );
  });

  it("does not treat the allow flag as a production class", () => {
    assert.match(
      livePaymentNetworkRefusal(guardEnv({ CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1" })) ?? "",
      /does not open a live payment/
    );
  });
});
