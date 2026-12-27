import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { invitationPackageI18nKeys, localizeInvitationPackageCta } from "../package-i18n";
import { DEFAULT_TRANSLATIONS } from "@/lib/i18n/default-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

describe("invitation package landing i18n", () => {
  it("ships EN/FR/zh copy for every homepage package key", () => {
    const catalog = new Set(DEFAULT_TRANSLATIONS.map((row) => `${row.namespace}.${row.key}`));
    for (const key of invitationPackageI18nKeys()) {
      assert.equal(catalog.has(key), true, `missing catalog key ${key}`);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
  });

  it("localizes homepage package CTAs", () => {
    const t = (key: string) => ZH_MESSAGES[key] ?? key;
    assert.equal(localizeInvitationPackageCta("starter", "Get started", t), "开始使用");
    assert.equal(localizeInvitationPackageCta("celebration", "Choose Classic", t), "选择 Classic");
  });
});
