import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { refusalForOutboundCustomerUrl } from "@/lib/app-url";

describe("provider return URLs", () => {
  it("refuses a non-canonical callback before a provider would be called", () => {
    for (const url of [
      "https://evil.example/dashboard/wallet?payment=callback",
      "https://celeventic.com/dashboard/wallet?payment=callback",
      "https://celeventic.org/dashboard/wallet?payment=callback",
      "http://www.celeventic.com/dashboard/wallet?payment=callback",
      "http://10.0.0.8:3000/dashboard/wallet?payment=callback",
      "http://127.0.0.1:3000/dashboard/wallet?payment=callback",
      "http://0.0.0.0:3000/dashboard/wallet?payment=callback",
    ]) {
      assert.match(refusalForOutboundCustomerUrl(url, "production") ?? "", /canonical/, url);
    }
    assert.equal(
      refusalForOutboundCustomerUrl("https://www.celeventic.com/dashboard/wallet?payment=callback", "production"),
      null
    );
    assert.equal(
      refusalForOutboundCustomerUrl("https://api.paystack.co/transaction/initialize", "production")?.includes("api.paystack.co"),
      false
    );
  });

  it("still allows an explicit loopback callback outside production", () => {
    assert.equal(
      refusalForOutboundCustomerUrl("http://localhost:3000/dashboard/wallet?payment=callback", "development"),
      null
    );
    assert.equal(
      refusalForOutboundCustomerUrl("http://127.0.0.1:3025/dashboard/wallet?payment=callback", "test"),
      null
    );
  });
});
