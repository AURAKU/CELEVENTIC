import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analyzePhoneIdentity,
  buildCredentialPhoneLookupCandidates,
  canonicalizeSignupPhone,
  classifyAuthIdentifier,
  classifyIdentityMatchCount,
  credentialPhoneRateLimitKey,
  distinctUsersById,
  normalizeAuthEmail,
} from "../phone-identity";

describe("shared auth identifier identity", () => {
  it("classifies email vs phone and lowercases email", () => {
    assert.equal(classifyAuthIdentifier("  Ada@Celeventic.com "), "email");
    assert.equal(classifyAuthIdentifier("0244123456"), "phone");
    assert.equal(classifyAuthIdentifier("   "), "empty");
    assert.equal(normalizeAuthEmail("  Ada@Celeventic.com "), "ada@celeventic.com");
  });

  it("matches Ghana legacy local, 233, and E.164 forms without assuming every number is Ghanaian", () => {
    const local = buildCredentialPhoneLookupCandidates("0244123456");
    assert.ok(local.includes("0244123456"));
    assert.ok(local.includes("+233244123456"));
    assert.ok(local.includes("233244123456"));

    const e164 = buildCredentialPhoneLookupCandidates("+233244123456");
    assert.ok(e164.includes("+233244123456"));
    assert.ok(e164.includes("0244123456"));

    const spaced = buildCredentialPhoneLookupCandidates("+233 24 412 3456");
    assert.ok(spaced.includes("+233244123456"));
    assert.ok(spaced.includes("0244123456"));

    const bare = buildCredentialPhoneLookupCandidates("233244123456");
    assert.ok(bare.includes("233244123456"));
    assert.ok(bare.includes("+233244123456"));
    assert.ok(bare.includes("0244123456"));
  });

  it("preserves international E.164 and does not rewrite it to Ghana", () => {
    const uk = analyzePhoneIdentity("+44 7911 123456");
    assert.ok(uk);
    assert.equal(uk!.ghanaConfident, false);
    assert.equal(uk!.internationalConfident, true);
    assert.equal(uk!.e164, "+447911123456");
    assert.equal(uk!.candidates.includes("+2337911123456"), false);
    assert.ok(uk!.candidates.includes("+447911123456"));
    assert.ok(uk!.candidates.includes("447911123456"));

    const us = buildCredentialPhoneLookupCandidates("+1 (202) 555-0123");
    assert.ok(us.includes("+12025550123"));
    assert.equal(us.some((value) => value.startsWith("+233")), false);
  });

  it("does not treat a UK national 07 number as Ghanaian when no country hint is present", () => {
    const ukLocal = analyzePhoneIdentity("07911123456");
    assert.ok(ukLocal);
    assert.equal(ukLocal!.ghanaConfident, false);
    assert.equal(ukLocal!.candidates.includes("+2337911123456"), false);
    assert.ok(ukLocal!.candidates.includes("07911123456"));
  });

  it("canonicalizes new writes only when country is confident", () => {
    assert.equal(canonicalizeSignupPhone("0244123456"), "+233244123456");
    assert.equal(canonicalizeSignupPhone("+44 7911 123456"), "+447911123456");
    assert.equal(canonicalizeSignupPhone("07911123456"), "07911123456");
    assert.equal(
      canonicalizeSignupPhone("07911123456", { countryHint: "GB" }),
      "+447911123456"
    );
  });

  it("uses a stable rate-limit key across Ghana aliases and keeps international keys distinct", () => {
    assert.equal(credentialPhoneRateLimitKey("0244123456"), "+233244123456");
    assert.equal(credentialPhoneRateLimitKey("+233244123456"), "+233244123456");
    assert.equal(credentialPhoneRateLimitKey("+44 7911 123456"), "+447911123456");
    assert.notEqual(credentialPhoneRateLimitKey("07911123456"), "+2337911123456");
  });

  it("fails closed when more than one distinct user matches", () => {
    assert.equal(classifyIdentityMatchCount(0), "none");
    assert.equal(classifyIdentityMatchCount(1), "unique");
    assert.equal(classifyIdentityMatchCount(2), "ambiguous");
    const distinct = distinctUsersById([{ id: "a" }, { id: "a" }, { id: "b" }]);
    assert.equal(distinct.length, 2);
  });
});
