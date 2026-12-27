import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TRANSLATIONS } from "@/lib/i18n/default-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

const SOFT_INTRO_KEYS = [
  "invite.ix3_open_invitation_cta",
  "invite.soft_open_ready",
  "invite.soft_tap_begin",
  "invite.soft_opening",
  "invite.soft_enter",
  "invite.soft_try_again",
  "invite.soft_continue_silent",
  "invite.soft_skip",
  "invite.soft_skip_aria",
  "invite.soft_continue_aria",
  "invite.soft_retry_aria",
  "invite.soft_film_failed",
  "invite.soft_sound_failed",
  "invite.soft_lockup_celebrate",
  "invite.soft_lockup_event",
  "invite.soft_lockup_ticket",
];

describe("invitation soft-intro i18n", () => {
  it("ships EN/FR/zh copy for the live opening gate", () => {
    const catalog = new Map(DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row]));
    for (const key of SOFT_INTRO_KEYS) {
      const row = catalog.get(key);
      assert.ok(row?.enValue?.trim(), `missing EN ${key}`);
      assert.ok(row?.frValue?.trim(), `missing FR ${key}`);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh ${key}`);
    }
    assert.equal(catalog.get("invite.ix3_open_invitation_cta")?.frValue, "Ouvrir l'invitation");
    assert.equal(ZH_MESSAGES["invite.ix3_open_invitation_cta"], "打开请柬");
  });
});
