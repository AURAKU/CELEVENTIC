import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCredentialPhoneLookupCandidates,
  credentialPhoneRateLimitKey,
} from "../credential-phone-lookup";

describe("credential phone lookup candidates", () => {
  it("returns empty for email-shaped input", () => {
    assert.deepEqual(buildCredentialPhoneLookupCandidates("ada@celeventic.com"), []);
  });

  it("includes local and E.164 Ghana variants", () => {
    const local = buildCredentialPhoneLookupCandidates("0244123456");
    assert.ok(local.includes("0244123456"));
    assert.ok(local.includes("+233244123456"));

    const e164 = buildCredentialPhoneLookupCandidates("+233244123456");
    assert.ok(e164.includes("+233244123456"));
    assert.ok(e164.includes("0244123456"));
  });

  it("strips spaces from typed numbers", () => {
    const spaced = buildCredentialPhoneLookupCandidates("+233 24 412 3456");
    assert.ok(spaced.includes("+233244123456"));
    assert.ok(spaced.includes("0244123456"));
  });

  it("uses E.164 for rate-limit keys across local and international typing", () => {
    assert.equal(credentialPhoneRateLimitKey("0244123456"), "+233244123456");
    assert.equal(credentialPhoneRateLimitKey("+233244123456"), "+233244123456");
  });
});
