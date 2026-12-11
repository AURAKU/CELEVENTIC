import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";

describe("live payment network guard", () => {
  it("refuses tests, the integration database, and the preview URL", () => {
    assert.match(
      livePaymentNetworkRefusal({ NODE_TEST_CONTEXT: "1", CELEVENTIC_ALLOW_LIVE_PAYMENTS: "" }) ?? "",
      /Automated tests/
    );
    assert.match(
      livePaymentNetworkRefusal({ DATABASE_URL: "file:/tmp/shop-moq.db" }) ?? "",
      /local copy/
    );
    assert.match(
      livePaymentNetworkRefusal({ NEXTAUTH_URL: "http://127.0.0.1:3025" }) ?? "",
      /integration preview/
    );
  });

  it("leaves a public production host alone", () => {
    assert.equal(
      livePaymentNetworkRefusal({
        DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
        NEXTAUTH_URL: "https://www.celeventic.com",
        NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
      }),
      null
    );
  });

  it("allows an explicit owner override", () => {
    assert.equal(
      livePaymentNetworkRefusal({
        CELEVENTIC_ALLOW_LIVE_PAYMENTS: "1",
        NODE_TEST_CONTEXT: "1",
      }),
      null
    );
  });
});
