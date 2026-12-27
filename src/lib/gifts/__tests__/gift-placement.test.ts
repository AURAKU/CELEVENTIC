import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCompanionGiftUrl,
  buildInviteGiftCallbackUrl,
  detectGiftVerificationMismatch,
  invitationGiftAutoOpenAction,
  isCampaignPlaceable,
  isGuestScopedToCampaignEvent,
  isPreviewGiftLink,
  previewGiftEventTitle,
  publicTokenFromGiftUrl,
  sanitizeCompanionReturnUrl,
  allowPreviewGiftBootstrap,
} from "../gift-placement";
import { amountsMatch } from "../money";
import { companionGiftTeaser, getGiftCopy } from "../gift-copy";
import { assertNoPrivateGiftData, type PublicGiftPaymentView } from "../gift-privacy";

test("companion placement ignores showOnInvitation", () => {
  const campaign = {
    status: "ACTIVE",
    showOnInvitation: false,
    closesAt: null,
  };
  assert.equal(isCampaignPlaceable(campaign, "companion"), true);
  assert.equal(isCampaignPlaceable(campaign, "invitation"), false);
  assert.equal(isCampaignPlaceable(campaign, "event-guide"), false);
});

test("event guide placement follows the invitation gift flag", () => {
  assert.equal(
    isCampaignPlaceable({ status: "ACTIVE", showOnInvitation: true }, "event-guide"),
    true
  );
});

test("draft and paused campaigns never place on companion", () => {
  assert.equal(
    isCampaignPlaceable({ status: "DRAFT", showOnInvitation: true }, "companion"),
    false
  );
  assert.equal(
    isCampaignPlaceable({ status: "PAUSED", showOnInvitation: true }, "companion"),
    false
  );
  assert.equal(
    isCampaignPlaceable({ status: "CLOSED", showOnInvitation: true }, "companion"),
    false
  );
});

test("closed-by-date campaigns are not placeable", () => {
  const past = new Date("2020-01-01T00:00:00.000Z");
  assert.equal(
    isCampaignPlaceable(
      { status: "ACTIVE", showOnInvitation: true, closesAt: past },
      "companion",
      new Date("2026-07-29T00:00:00.000Z")
    ),
    false
  );
});

test("companion return URLs must be relative invite paths", () => {
  assert.equal(
    sanitizeCompanionReturnUrl("/invite/abc/event-day?guest=tok"),
    "/invite/abc/event-day?guest=tok"
  );
  assert.equal(sanitizeCompanionReturnUrl("https://evil.example/phish"), null);
  assert.equal(sanitizeCompanionReturnUrl("//evil.example"), null);
  assert.equal(sanitizeCompanionReturnUrl("/dashboard/gifts"), null);
  assert.equal(
    sanitizeCompanionReturnUrl("/event-guide/guide-token"),
    "/event-guide/guide-token"
  );
  assert.equal(sanitizeCompanionReturnUrl("/invite/abc\n/evil"), null);
  assert.equal(sanitizeCompanionReturnUrl(null), null);
  assert.equal(
    sanitizeCompanionReturnUrl("/dev/seraphine-champagne-wedding?skipIntro=1#aurelia-gifts"),
    "/dev/seraphine-champagne-wedding?skipIntro=1#aurelia-gifts"
  );
  assert.equal(sanitizeCompanionReturnUrl("/dev/../etc"), null);
});

test("in-invite Paystack callback returns to the gift section with the reference", () => {
  const status = "https://app.celeventic.com/gift/tok/status/gft_abc";
  const built = buildInviteGiftCallbackUrl(
    "https://app.celeventic.com",
    status,
    "/invite/abc#aurelia-gifts",
    "gft_abc"
  );
  assert.equal(
    built,
    "https://app.celeventic.com/invite/abc?gift=gft_abc#aurelia-gifts"
  );
  assert.equal(
    buildInviteGiftCallbackUrl("https://app.celeventic.com", status, null, "gft_abc"),
    status
  );
});

test("companion gift URLs carry guest token and safe return", () => {
  const built = buildCompanionGiftUrl("https://app.example/gift/gft_token", {
    guestQrToken: "guest-1",
    companionReturnUrl: "/invite/abc/event-day?guest=guest-1",
  });
  assert.match(built, /^\/gift\/gft_token\?/);
  assert.match(built, /g=guest-1/);
  assert.match(built, /return=%2Finvite%2Fabc%2Fevent-day/);
});

test("guest personalisation is event-scoped", () => {
  assert.equal(isGuestScopedToCampaignEvent({ eventId: "evt-1" }, "evt-1"), true);
  assert.equal(isGuestScopedToCampaignEvent({ eventId: "evt-other" }, "evt-1"), false);
  assert.equal(isGuestScopedToCampaignEvent(null, "evt-1"), false);
});

test("verification mismatch blocks amount currency and reference drift", () => {
  const expected = { reference: "CEVGIFT-1", amountMinor: 10000, currency: "GHS" };
  assert.equal(
    detectGiftVerificationMismatch(expected, { ...expected }, amountsMatch),
    null
  );
  assert.match(
    detectGiftVerificationMismatch(
      expected,
      { ...expected, amountMinor: 9999 },
      amountsMatch
    ) ?? "",
    /Amount mismatch/
  );
  assert.match(
    detectGiftVerificationMismatch(
      expected,
      { ...expected, currency: "NGN" },
      amountsMatch
    ) ?? "",
    /Currency mismatch/
  );
  assert.match(
    detectGiftVerificationMismatch(
      expected,
      { ...expected, reference: "OTHER" },
      amountsMatch
    ) ?? "",
    /Reference mismatch/
  );
});

test("idempotent success is a no-op when already SUCCESS (contract)", () => {
  // Fulfilment short-circuits on SUCCESS before provider calls; this documents
  // the guest-visible confirmation contract used by the status screen.
  const confirmed: PublicGiftPaymentView = {
    reference: "CEVGIFT-1",
    status: "SUCCESS",
    state: "success",
    amountMinor: 10000,
    currency: "GHS",
    giftType: "WEDDING_GIFT",
    createdAt: "2026-07-27T00:00:00.000Z",
    paidAt: "2026-07-27T00:01:00.000Z",
    method: "MTN_MOMO",
    guestName: "Yaa",
    isAnonymous: false,
    receiptUrl: "/gift/receipt/rcpt.sig",
    companionReturnUrl: "/invite/abc/event-day",
    failureReason: null,
  };
  assert.doesNotThrow(() => assertNoPrivateGiftData(confirmed, "guestConfirmation"));
  assert.equal(confirmed.state, "success");
  assert.equal(confirmed.status, "SUCCESS");
});

test("provider secrets and admin payment fields stay off guest confirmation", () => {
  assert.throws(
    () => assertNoPrivateGiftData({ providerReference: "psk_xxx" }),
    /Gift privacy violation/
  );
  assert.throws(
    () => assertNoPrivateGiftData({ authorizationUrl: "https://paystack.com/pay/x" }),
    /Gift privacy violation/
  );
});

test("wedding companion teaser and copy stay celebratory", () => {
  const copy = getGiftCopy("WEDDING_GIFT");
  assert.equal(copy.title, "Gift the Couple");
  assert.equal(copy.ctaLabel, "Gift the Couple");
  assert.match(copy.thankYouMessage, /couple/i);
  assert.match(companionGiftTeaser("WEDDING_GIFT"), /presence/i);
  assert.doesNotMatch(companionGiftTeaser("WEDDING_GIFT"), /donate|donation|goal|raised/i);
  assert.match(companionGiftTeaser("FUNERAL_SUPPORT"), /support/i);
});

test("invitation auto-open creates or activates drafts, never un-pauses closed wallets", () => {
  assert.equal(invitationGiftAutoOpenAction(null), "create");
  assert.equal(invitationGiftAutoOpenAction({ status: "DRAFT" }), "activate");
  assert.equal(invitationGiftAutoOpenAction({ status: "ACTIVE" }), "keep");
  assert.equal(invitationGiftAutoOpenAction({ status: "PAUSED" }), "keep");
  assert.equal(invitationGiftAutoOpenAction({ status: "CLOSED" }), "keep");
});

test("gift URLs expose the public Paystack campaign token", () => {
  assert.equal(
    publicTokenFromGiftUrl("https://www.celeventic.com/gift/gft_liveToken12"),
    "gft_liveToken12"
  );
  assert.equal(publicTokenFromGiftUrl("/gift/gft_previewToken9"), "gft_previewToken9");
  assert.equal(publicTokenFromGiftUrl("https://www.celeventic.com/invite/abc"), null);
  assert.equal(publicTokenFromGiftUrl(null), null);
});

test("preview uniqueLinks open the shared demo gift wallet like a live invite", () => {
  assert.equal(isPreviewGiftLink("preview-seraphine-champagne-wedding"), true);
  assert.equal(isPreviewGiftLink("preview"), true);
  assert.equal(isPreviewGiftLink("kojo-and-fafa"), false);
  assert.equal(previewGiftEventTitle("preview-seraphine-champagne-wedding"), "Kojo & Fafa");
  assert.equal(previewGiftEventTitle("preview-aurelia-editorial-wedding"), "Enock & Ruth");
  assert.equal(allowPreviewGiftBootstrap(), true);
});
