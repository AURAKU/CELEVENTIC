import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  clampAttendingCount,
  localizeRsvpGuestFeedback,
  localizeRsvpPartyCopy,
  rsvpAcceptedThankYou,
  rsvpContrastRatio,
  rsvpGuestFeedback,
  rsvpGuestFeedbackSurface,
  rsvpPartyCapacityLine,
  rsvpPartySlotGuidance,
  RSVP_FEEDBACK_CREAM,
  RSVP_FEEDBACK_INK,
} from "../rsvp-party-slots";
import { buildStaticMessageDictionaries } from "@/lib/i18n/static-messages";
import { resolveTranslation } from "@/lib/i18n/translate";

describe("rsvp party slots", () => {
  it("clamps attending within the invitation allowance", () => {
    assert.equal(clampAttendingCount(0, 3), 1);
    assert.equal(clampAttendingCount(2, 3), 2);
    assert.equal(clampAttendingCount(9, 3), 3);
  });

  it("states exact total guest capacity for solo and plus-one invitations", () => {
    assert.equal(rsvpPartyCapacityLine(1), "1 guest only");
    assert.equal(rsvpPartyCapacityLine(2), "2 guests only");
    assert.equal(rsvpPartyCapacityLine(4), "4 guests only");
  });

  it("reports remaining invitation seats while choosing a party size", () => {
    const full = rsvpPartySlotGuidance(3, 3);
    assert.equal(full.remaining, 0);
    assert.match(full.summary, /3 of 3/);
    assert.match(full.detail, /every seat/i);

    const partial = rsvpPartySlotGuidance(3, 1);
    assert.equal(partial.remaining, 2);
    assert.match(partial.summary, /just you/i);
    assert.match(partial.detail, /2 seats/i);
  });

  it("keeps Confirming status labels from mid-word wrapping (P1-7)", () => {
    const solo = rsvpPartySlotGuidance(1, 1);
    assert.match(solo.summary, /^Confirming\u00A01 seat$/);

    const party = rsvpPartySlotGuidance(3, 2);
    assert.match(party.summary, /^Confirming\u00A02 of 3 seats/);
    assert.equal(party.summary.includes("Confirming "), false);
  });

  it("thanks acceptances with the confirmed headcount", () => {
    assert.match(rsvpAcceptedThankYou(2, 3), /2 of 3 seats/i);
    assert.match(rsvpAcceptedThankYou(1, 1), /gratitude/i);
  });

  it("keeps Accept / Decline / Maybe wording in guest feedback", () => {
    const accept = rsvpGuestFeedback("ACCEPTED", 1, 1);
    assert.equal(accept.headline, "Accept");
    assert.equal(accept.whisper, "With joy");

    const decline = rsvpGuestFeedback("DECLINED");
    assert.equal(decline.headline, "Decline");
    assert.equal(decline.whisper, "With regret");
    assert.match(decline.body, /cannot join/i);

    const maybe = rsvpGuestFeedback("MAYBE");
    assert.equal(maybe.headline, "Maybe");
    assert.equal(maybe.whisper, "Still hoping");
    assert.match(maybe.body, /may still join/i);
  });

  it("localizes party-seat copy through the shared EN/FR/zh catalogs", () => {
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    const french = localizeRsvpPartyCopy(2, 2, tFr);
    const chinese = localizeRsvpPartyCopy(2, 2, tZh);
    assert.match(french.capacity, /invités/);
    assert.match(french.detail, /places/);
    assert.match(chinese.capacity, /宾客/);
    assert.match(chinese.summary, /席位/);
  });

  it("localizes Accept / Decline / Maybe feedback through the shared catalogs", () => {
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const accept = localizeRsvpGuestFeedback("ACCEPTED", 1, 1, tFr);
    assert.equal(accept.headline, "J'accepte");
    assert.equal(accept.whisper, "Avec joie");
    assert.match(accept.body, /gratitude/);
  });

  it("paints RSVP confirmation on solid cream with dark ink, never accent-on-accent wash", () => {
    const seraphine = rsvpGuestFeedbackSurface({
      accentColor: "#5F7A58",
      variant: "dark",
    });
    assert.equal(seraphine.backgroundColor, RSVP_FEEDBACK_CREAM);
    assert.equal(seraphine.thanksColor, RSVP_FEEDBACK_INK);
    assert.ok((rsvpContrastRatio(seraphine.thanksColor, seraphine.backgroundColor) ?? 0) >= 7);
    assert.ok((rsvpContrastRatio(seraphine.bodyColor, seraphine.backgroundColor) ?? 0) >= 7);
    assert.ok((rsvpContrastRatio(seraphine.whisperColor, seraphine.backgroundColor) ?? 0) >= 7);
    assert.ok((rsvpContrastRatio(seraphine.choiceColor, seraphine.backgroundColor) ?? 0) >= 7);
    assert.notEqual(seraphine.backgroundColor.toUpperCase(), "#5F7A5818");
    assert.notEqual(seraphine.color.toUpperCase(), "#5F7A58");

    for (const accent of ["#B65A37", "#C9A227", "#7dd3fc", "#0D9488", "#5F7A58"]) {
      const surface = rsvpGuestFeedbackSurface({ accentColor: accent, variant: "light" });
      assert.equal(surface.backgroundColor, RSVP_FEEDBACK_CREAM);
      assert.ok((rsvpContrastRatio(surface.thanksColor, surface.backgroundColor) ?? 0) >= 7, accent);
      assert.ok((rsvpContrastRatio(surface.bodyColor, surface.backgroundColor) ?? 0) >= 7, accent);
      assert.ok((rsvpContrastRatio(surface.choiceColor, surface.backgroundColor) ?? 0) >= 7, accent);
    }

    const paleInk = rsvpGuestFeedbackSurface({
      accentColor: "#C9A227",
      variant: "dark",
      textColor: "#F8F4EA",
    });
    assert.equal(paleInk.thanksColor, RSVP_FEEDBACK_INK);
  });

  it("keeps the shared RSVP panel off the faint accent wash", () => {
    const panel = readFileSync("src/components/invitation/shared/invitation-rsvp-panel.tsx", "utf8");
    assert.match(panel, /rsvpGuestFeedbackSurface/);
    assert.match(panel, /data-testid="rsvp-guest-feedback"/);
    assert.match(panel, /data-testid="rsvp-feedback-thanks"/);
    assert.match(panel, /data-testid="rsvp-feedback-choice"/);
    assert.doesNotMatch(panel, /\$\{accentColor\}18/);
    assert.doesNotMatch(panel, /backgroundColor: `\$\{accentColor\}18`/);
    assert.doesNotMatch(panel, /\$\{t\("rsvp\.thank_you"\)\} \$\{choice\.headline\}/);
  });

  it("keeps guest RSVP confirmation CSS off accent-on-wash recipes", () => {
    const funeral = readFileSync("src/components/invitation-pages/invitation-pages.css", "utf8");
    const ix3 = readFileSync(
      "src/components/invitation/experience3/modules/ix3-rsvp-experience.module.css",
      "utf8"
    );
    const fashion = readFileSync(
      "src/components/invitation/templates/luxury-fashion/luxury-fashion-flagship.module.css",
      "utf8"
    );
    const aurelia = readFileSync(
      "src/components/invitation/templates/aurelia-editorial-wedding.module.css",
      "utf8"
    );
    const funeralConfirmed = funeral.match(
      /\.inv-paged-root\[data-inv-category="funeral"\] \.inv-rsvp-confirmed \{[^}]+\}/
    )?.[0];
    const funeralTitle = funeral.match(
      /\.inv-paged-root\[data-inv-category="funeral"\] \.inv-rsvp-confirmed-title \{[^}]+\}/
    )?.[0];
    assert.ok(funeralConfirmed);
    assert.ok(funeralTitle);
    assert.match(funeralConfirmed, /var\(--inv-color-surface\)/);
    assert.doesNotMatch(funeralConfirmed, /14%, transparent/);
    assert.match(funeralTitle, /color: var\(--inv-color-ink\);/);
    const ix3Mark = ix3.match(/\.confirmationMark \{[^}]+\}/)?.[0];
    const ix3Panel = ix3.match(/\.confirmation \{[^}]+\}/)?.[0];
    assert.ok(ix3Mark);
    assert.ok(ix3Panel);
    assert.match(ix3Mark, /color: var\(--ix3-text/);
    assert.doesNotMatch(ix3Panel, /8%, transparent/);
    assert.match(
      fashion,
      /\.ff-rsvp-confirmed-detail\) \{\n  margin: 0\.45rem 0 0;\n  font-size: 0\.92rem;\n  color: var\(--ff-espresso/
    );
    assert.match(aurelia, /\[data-testid="rsvp-guest-feedback"\]/);
    assert.match(aurelia, /background-color: #fffdf8 !important;/);
  });
});
