import assert from "node:assert/strict";
import { describe, it } from "node:test";

function assertPaystackKeyShapes(publicKey?: string, secret?: string) {
  if (publicKey && !/^pk_(test|live)_/i.test(publicKey)) {
    throw new Error("Paystack public key should start with pk_test_ or pk_live_");
  }
  if (secret && !/^sk_(test|live)_/i.test(secret)) {
    throw new Error("Paystack secret key should start with sk_test_ or sk_live_");
  }
}

describe("Paystack admin connect key shapes", () => {
  it("accepts test and live key pairs", () => {
    assert.doesNotThrow(() =>
      assertPaystackKeyShapes("pk_test_abc", "sk_test_abc")
    );
    assert.doesNotThrow(() =>
      assertPaystackKeyShapes("pk_live_abc", "sk_live_abc")
    );
  });

  it("rejects swapped or malformed keys", () => {
    assert.throws(() => assertPaystackKeyShapes("sk_test_abc", "pk_test_abc"));
    assert.throws(() => assertPaystackKeyShapes("public", "sk_test_abc"));
    assert.throws(() => assertPaystackKeyShapes("pk_test_abc", "secret"));
  });
});
