import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  guideArticleTranslate,
  localizeGuestGuideArticle,
  localizeGuestGuideCardForLocale,
  localizeGuideStoryboard,
} from "@/lib/celeventic-guide/guest-article-i18n";

describe("guide card server locale", () => {
  it("localizes organizer cards for zh and fr API consumers", () => {
    const card = {
      slug: "create-an-event",
      title: "Create an Event",
      summary: "Start a new event workspace with type, details, and package. Free packages attach immediately. Paid packages attach only after payment.",
    };
  const zh = localizeGuestGuideCardForLocale(card, "zh");
  assert.equal(zh.title, "创建活动");
  assert.match(zh.summary, /活动/);
  const fr = localizeGuestGuideCardForLocale(card, "fr");
  assert.match(fr.title, /événement|Événement|evenement/i);
  });

  it("upgrades stale gift Guide defaults and keeps host-edited copy", () => {
    const stale = localizeGuestGuideArticle(
      {
        slug: "guest-gifts",
        title: "Send a Gift",
        summary: "How guests send cash gifts or registry contributions from the invitation.",
        body: "How guests send cash gifts or registry contributions from the invitation.",
        steps: [
          { title: "Open Gifts", body: "From your invitation, choose the gifts or contribute action." },
          { title: "Choose amount", body: "Pick an amount and add a short note if you like." },
          { title: "Confirm", body: "You'll see a receipt when payment succeeds." },
        ],
      },
      guideArticleTranslate("fr")
    );
    assert.match(stale.summary, /portefeuille/i);
    assert.match(stale.steps[0].body, /portefeuille/i);
    assert.match(stale.steps[2].body, /argent réel/i);
    const edited = localizeGuestGuideArticle(
      {
        slug: "guest-gifts",
        title: "Send a Gift",
        summary: "Host-edited gift summary",
        steps: [{ title: "Open Gifts", body: "Host-edited gift step" }],
      },
      guideArticleTranslate("fr")
    );
    assert.equal(edited.summary, "Host-edited gift summary");
    assert.equal(edited.steps[0].body, "Host-edited gift step");
  });

  it("localizes stale create-event summaries and walkthrough beats", () => {
    const card = localizeGuestGuideCardForLocale(
      {
        slug: "create-an-event",
        title: "Create an Event",
        summary: "Start a new event workspace with type, details, and package.",
      },
      "fr"
    );
    assert.match(card.summary, /forfait/i);
    const localized = localizeGuestGuideArticle(
      {
        slug: "organizer-gifts",
        title: "Gifts & Contributions",
        summary: "Enable guest gifts, monitor contributions, and thank givers.",
        steps: [
          {
            title: "Enable gifts",
            body: "Turn on the gift wallet for your event. Guests cannot open gift checkout while it stays off.",
          },
        ],
      },
      guideArticleTranslate("fr")
    );
    const storyboard = localizeGuideStoryboard(
      {
        key: "organizer-gifts",
        title: "Gifts & Contributions",
        aspect: "16:9",
        videoUrl: null,
        posterUrl: null,
        captionsEnUrl: null,
        captionsFrUrl: null,
        notes: "test",
        beats: [
          {
            id: "beat-1",
            title: "Enable gifts",
            narration: "Turn on the gift wallet for your event. Guests cannot open gift checkout while it stays off.",
            motionKey: "step-1",
            durationMs: 2400,
            captionEn: "Enable gifts",
          },
        ],
      },
      localized
    );
    assert.match(storyboard.beats[0].title, /cadeau/i);
    assert.match(storyboard.beats[0].narration, /portefeuille/i);
  });
});