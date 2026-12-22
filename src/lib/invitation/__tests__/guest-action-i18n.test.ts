import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ACTION_I18N_KEYS, INVITATION_ACTION_KEYS } from "@/lib/invitation/guest-portal-actions";
import { DEFAULT_TRANSLATIONS } from "@/lib/i18n/default-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

describe("guest invitation action labels", () => {
  it("maps every dock action to EN, FR, and zh copy", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of INVITATION_ACTION_KEYS) {
      const i18nKey = ACTION_I18N_KEYS[key];
      const row = catalog.get(i18nKey);
      assert.ok(row, `missing catalog row for ${i18nKey}`);
      assert.ok(row.enValue.trim().length > 0);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[i18nKey]?.trim(), `missing zh copy for ${i18nKey}`);
    }
    assert.ok(catalog.get("invite.action_copied"));
    assert.ok(ZH_MESSAGES["invite.action_copied"]);
    assert.ok(catalog.get("invite.action_unmute"));
    assert.ok(ZH_MESSAGES["invite.action_unmute"]);
    assert.ok(catalog.get("invite.action_mute"));
    assert.ok(ZH_MESSAGES["invite.action_mute"]);
  });
});
