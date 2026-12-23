import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localizeGuestGuideCardForLocale } from "@/lib/celeventic-guide/guest-article-i18n";

describe("guide card server locale", () => {
  it("localizes organizer cards for zh and fr API consumers", () => {
    const card = {
      slug: "create-an-event",
      title: "Create an Event",
      summary: "Start a new event workspace with type, details, and package.",
    };
  const zh = localizeGuestGuideCardForLocale(card, "zh");
  assert.equal(zh.title, "创建活动");
  assert.match(zh.summary, /活动/);
  const fr = localizeGuestGuideCardForLocale(card, "fr");
  assert.match(fr.title, /événement|Événement|evenement/i);
  });
});