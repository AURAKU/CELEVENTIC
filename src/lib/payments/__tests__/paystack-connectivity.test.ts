import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  authenticatePaystackSecret,
  paystackAuthenticationMessage,
  paystackKeyPairIssue,
  paystackSecretMode,
} from "../paystack-connectivity";

describe("Paystack connectivity probe", () => {
  it("does not treat a live public-key prefix as authentication", () => {
    assert.equal(paystackSecretMode("sk_live_example"), "live");
    assert.equal(
      paystackKeyPairIssue("sk_live_example", "pk_test_example"),
      "Public key environment does not match the secret key. Use both live or both test."
    );
    assert.equal(paystackAuthenticationMessage({
      ok: true,
      httpStatus: 200,
      mode: "live",
      decryptOk: true,
    }).includes("public key"), false);
  });

  it("authenticates against /balance and discards body amounts", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: RequestInfo | URL) => {
      calls.push(String(url));
      return new Response(JSON.stringify({ status: true, data: [{ currency: "GHS", balance: 999999 }] }), {
        status: 200,
      });
    }) as typeof fetch;
    const result = await authenticatePaystackSecret("sk_test_example", fetchImpl);
    assert.deepEqual(calls, ["https://api.paystack.co/balance"]);
    assert.equal(result.ok, true);
    const message = paystackAuthenticationMessage({
      ok: result.ok,
      httpStatus: result.httpStatus,
      mode: "test",
      decryptOk: true,
    });
    assert.equal(message.includes("999999"), false);
    assert.match(message, /test mode/);
  });

  it("does not present live authentication as checkout when the host is blocked", () => {
    const message = paystackAuthenticationMessage({
      ok: true,
      httpStatus: 200,
      mode: "live",
      decryptOk: true,
      liveCheckoutRefusal: "This database is a local copy. Live provider checkout is refused.",
    });
    assert.match(message, /authenticated in live mode/);
    assert.match(message, /Live checkout is blocked/);
    assert.match(message, /local copy/);
  });

  it("reports decrypt failure without echoing ciphertext", () => {
    const message = paystackAuthenticationMessage({
      ok: false,
      httpStatus: 0,
      mode: "unknown",
      decryptOk: false,
    });
    assert.match(message, /cannot be decrypted/);
    assert.equal(message.includes("sk_"), false);
  });
});
