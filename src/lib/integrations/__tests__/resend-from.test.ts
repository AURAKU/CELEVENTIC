import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mergeResendFromConfig,
  normalizeResendFromAddress,
  resolveResendFromAddress,
} from "../resend-from";

describe("Resend from-address resolution", () => {
  it("normalizes a verified domain into a from address", () => {
    assert.equal(normalizeResendFromAddress("mail.example.com"), "Celeventic <noreply@mail.example.com>");
  });

  it("prefers stored config over public key and environment", () => {
    assert.equal(
      resolveResendFromAddress({
        publicKey: "other.example.com",
        configFrom: "noreply@stored.example",
        envFrom: "env@example.com",
      }),
      "noreply@stored.example"
    );
  });

  it("copies a from-domain public key into config.fromEmail", () => {
    const merged = mergeResendFromConfig("RESEND", "mail.example.com", {});
    assert.equal(merged?.fromEmail, "Celeventic <noreply@mail.example.com>");
  });
});
