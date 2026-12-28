import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GUEST_CONTEXTUAL_TOPICS } from "@/lib/celeventic-guide/guest-zero-experience";
import {
  guestHelpI18nKeysForTopic,
  localizeGuestHelpTopic,
} from "@/lib/celeventic-guide/guest-help-i18n";
import { localizeRsvpGuestFeedback } from "@/lib/invitation/rsvp-party-slots";
import {
  ix3RsvpI18nKeys,
  localizeIx3RsvpFamilyCopy,
} from "@/lib/invitation/ix3-rsvp-i18n";
import {
  guestIntroI18nKeys,
  localizeGuestIntroBeat,
} from "@/lib/celeventic-guide/guest-intro-i18n";
import { GUEST_ZERO_INTRO_BEATS } from "@/lib/celeventic-guide/guest-zero-experience";
import { guestWishesI18nKeys, localizeGuestWishesDefault } from "@/lib/invitation/guest-wishes-i18n";
import {
  fashionHouseI18nKeys,
  localizeFashionHouse,
} from "@/lib/experience/luxury-fashion/fashion-house-i18n";
import { LUXURY_FASHION_HOUSE_DEFAULTS } from "@/lib/experience/luxury-fashion/house-defaults";
import { FEMMORA_HOUSE_DEFAULTS } from "@/lib/experience/luxury-fashion/femmora-preset";
import {
  giftI18nKeys,
  localizeGiftCampaign,
  localizeGiftDefault,
} from "@/lib/gifts/gift-i18n";
import { getGiftCopy } from "@/lib/gifts/gift-copy";
import type { PublicGiftCampaignView } from "@/lib/gifts/gift-privacy";
import { localizeSeatingHoldMessage, seatingI18nKeys } from "@/lib/seating/seating-i18n";
import {
  allGuestArticleI18nKeys,
  localizeGuestGuideArticle,
} from "@/lib/celeventic-guide/guest-article-i18n";
import { ix3HeadingI18nKeys } from "@/lib/invitation/ix3-heading-i18n";
import { ix3DefaultI18nKeys, localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import {
  funeralPageI18nKeys,
  localizeFuneralCoverDefaults,
  localizeFuneralProgramme,
} from "@/lib/invite-blueprints/funeral-page-i18n";
import { buildFuneralProgramme } from "@/lib/invite-blueprints/funeral-invitation-copy";
import { formatInvitationDateParts } from "@/lib/invitation-templates";
import {
  localizePlaceCardAllowance,
  localizePlaceCardHeading,
  localizePlaceCardPresetLabel,
  localizePlaceCardRecipient,
  placeCardI18nKeys,
} from "@/lib/invitation-features/place-card-i18n";
import {
  guestCrmNestedI18nKeys,
  localizeAllowanceHint,
  localizeDescribeAllowance,
  localizePartyTypeLabel,
} from "@/lib/guest-search/guest-crm-i18n";
import {
  guestOpsI18nKeys,
  localizeAuditBadge,
  localizeAuditHint,
  localizeCreateHostLabel,
  localizeEventTypeLabel,
  localizeImportIssueMessage,
  localizeImportRequestError,
  localizeImportStatus,
  localizeVendorAccessLabel,
  localizeVendorTypeLabel,
  localizeVendorZone,
} from "@/lib/guest-search/guest-ops-i18n";
import {
  localizeAdminGuideStatus,
  localizeBookingStatus,
  localizeCoverageStatus,
  localizeOnboardingIntentCopy,
  localizeTicketTypeLabel,
  localizeWorkspaceLabel,
  localizeVendorSignupType,
  localizeVenueKind,
  localizeCalendarAccountStatus,
  localizeInspirationSeed,
  localizeVendorCategory,
  localizeVendorLeadStatus,
  localizeVendorQuoteStatus,
  localizeCampaignStatus,
  localizeQrHubKind,
  localizeQrHubSeed,
  localizeQrHubStatus,
  localizeSettingsRole,
  localizeGiftWalletType,
  localizeCinematicTagline,
  localizeCeleYouUsernameCopy,
  localizeSeatingConflictText,
  localizeSeatingSuggestionReason,
  localizeSeatingZoneName,
  localizeFlyerStatus,
  localizeFlyerType,
  organizerChromeI18nKeys,
} from "@/lib/dashboard/organizer-chrome-i18n";
import {
  localizeHubTabLabel,
  localizePublishCheckDetail,
  localizePublishCheckLabel,
  localizeStudioSceneTitle,
  studioChromeI18nKeys,
} from "@/lib/invitation-studio/studio-chrome-i18n";
import {
  admissionChromeI18nKeys,
  localizeAdmissionChromeMessage,
} from "@/lib/admission/admission-chrome-i18n";
import {
  guideChromeI18nKeys,
  localizeGuideRoleLabel,
  localizeGuestQuickAction,
} from "@/lib/celeventic-guide/guide-chrome-i18n";
import { GUEST_QUICK_ACTIONS } from "@/lib/celeventic-guide/guest-zero-experience";
import { localizedGuestSearchSlugs } from "@/lib/celeventic-guide/guest-guide-search";
import { guideSearchTokens } from "@/lib/celeventic-guide/search";
import { DEFAULT_TRANSLATIONS } from "@/lib/i18n/default-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";
import { buildStaticMessageDictionaries } from "@/lib/i18n/static-messages";
import { resolveTranslation } from "@/lib/i18n/translate";

describe("guest RSVP and help i18n", () => {
  it("localizes Accept / Decline / Maybe thank-you copy in FR and zh", () => {
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);

    const frenchAccept = localizeRsvpGuestFeedback("ACCEPTED", 2, 3, tFr);
    assert.equal(frenchAccept.headline, "J'accepte");
    assert.equal(frenchAccept.whisper, "Avec joie");
    assert.match(frenchAccept.body, /2 places sur 3/);

    const chineseDecline = localizeRsvpGuestFeedback("DECLINED", 1, 1, tZh);
    assert.equal(chineseDecline.headline, "婉拒");
    assert.match(chineseDecline.body, /无法出席/);

    const frenchMaybe = localizeRsvpGuestFeedback("MAYBE", 1, 1, tFr);
    assert.equal(frenchMaybe.headline, "Peut-être");
    assert.match(frenchMaybe.body, /peut-être venir/);
  });

  it("ships EN/FR/zh copy for every guest help drawer topic", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    const chrome = [
      "guest_help.quick_help",
      "guest_help.what",
      "guest_help.do_next",
      "guest_help.why",
      "guest_help.after",
      "guest_help.more",
      "guest_help.close",
      "rsvp.sandbox_badge",
      "rsvp.thanks_solo",
      "rsvp.thanks_party",
      "rsvp.thanks_decline",
      "rsvp.thanks_maybe",
    ];
    for (const key of chrome) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }

    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string) => resolveTranslation(key, "fr", dicts.fr);
    const tZh = (key: string) => resolveTranslation(key, "zh", dicts.zh);

    for (const topic of GUEST_CONTEXTUAL_TOPICS) {
      for (const key of guestHelpI18nKeysForTopic(topic)) {
        const row = catalog.get(key);
        assert.ok(row, `missing catalog row for ${key}`);
        assert.ok(row.enValue.trim().length > 0);
        assert.ok(row.frValue.trim().length > 0);
        assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
      }
      const french = localizeGuestHelpTopic(topic, tFr);
      const chinese = localizeGuestHelpTopic(topic, tZh);
      assert.notEqual(french.title, topic.title);
      assert.ok(french.what.trim().length > 0);
      assert.ok(chinese.steps[0]?.body.trim().length > 0);
      assert.equal(french.steps.length, topic.steps.length);
    }
  });

  it("localizes Experience 3 RSVP family copy and Traditional Marriage thank-you defaults", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "invite.tm_with_gratitude",
      "invite.tm_thank_you_default",
      ...ix3RsvpI18nKeys(),
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }

    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string) => resolveTranslation(key, "fr", dicts.fr);
    const tZh = (key: string) => resolveTranslation(key, "zh", dicts.zh);
    const frenchHeritage = localizeIx3RsvpFamilyCopy("heritage", tFr);
    const chineseMemorial = localizeIx3RsvpFamilyCopy("memorial", tZh);
    assert.equal(frenchHeritage.accept, "Avec bénédiction");
    assert.match(frenchHeritage.acceptSuccess, /bénédiction/);
    assert.equal(chineseMemorial.prompt, "您会出席吗？");
    assert.match(resolveTranslation("invite.tm_thank_you_default", "fr", dicts.fr), /bénédiction/);
  });

  it("localizes fashion/Aurelia RSVP chrome and the guest Show Me Around intro", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "invite.fashion_rsvp_accept",
      "invite.fashion_share_heading",
      "invite.aurelia_accept",
      "invite.aurelia_whatsapp_rsvp",
      "common.next",
      "common.skip",
      "common.done",
      ...guestIntroI18nKeys(),
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }

    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string) => resolveTranslation(key, "zh", dicts.zh);
    assert.equal(tFr("invite.aurelia_accept"), "J'accepte avec joie");
    assert.equal(tZh("invite.fashion_share_heading"), "传递这份请柬");
    const frenchBeat = localizeGuestIntroBeat(GUEST_ZERO_INTRO_BEATS[0]!, tFr);
    assert.equal(frenchBeat.caption, "Voici votre invitation");
    assert.match(tFr("invite.aurelia_whatsapp_rsvp", { name: "Ama", partnerOne: "Ama", partnerTwo: "Kofi" }), /Ama/);
  });

  it("localizes default fashion house navigation and opening copy without rewriting custom labels", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      ...fashionHouseI18nKeys(),
      "invite.fashion_index",
      "invite.fashion_days",
      "invite.fashion_location_copied",
      "invite.fashion_opening_failed",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }

    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string) => resolveTranslation(key, "fr", dicts.fr);
    const frenchHouse = localizeFashionHouse(LUXURY_FASHION_HOUSE_DEFAULTS, tFr);
    assert.equal(frenchHouse.navLabels[0]?.label, "Entrer dans l'expérience");
    assert.equal(frenchHouse.unveilingLabel, "TOUCHER POUR OUVRIR");
    assert.equal(LUXURY_FASHION_HOUSE_DEFAULTS.navLabels[0]?.label, "Enter Experience");

    const custom = localizeFashionHouse(
      { ...LUXURY_FASHION_HOUSE_DEFAULTS, unveilingLabel: "Open the salon" },
      tFr
    );
    assert.equal(custom.unveilingLabel, "Open the salon");

    const femmora = localizeFashionHouse(FEMMORA_HOUSE_DEFAULTS, tFr);
    assert.equal(femmora.rsvpHeading, "Vous verra-t-on chez Femmora ?");
    assert.equal(FEMMORA_HOUSE_DEFAULTS.rsvpHeading, "Will we see you at Femmora?");
    assert.equal(frenchHouse.visitDayOptions?.length ?? 0, 0);
    const frenchFemmoraDays = localizeFashionHouse(FEMMORA_HOUSE_DEFAULTS, tFr);
    assert.equal(frenchFemmoraDays.visitDayOptions?.[0]?.label, "29 août");
    assert.equal(
      localizeGuestWishesDefault(FEMMORA_HOUSE_DEFAULTS.wishesTitle, tFr),
      "Compliments et vœux des invités à l'hôte de Femmora"
    );
    for (const key of guestWishesI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
  });

  it("localizes leftover guest portal, pass, album, and save-the-date captions", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "invite.event_details",
      "invite.contact_organizer",
      "invite.admission_show_gate",
      "invite.memory_vault",
      "invite.save_the_date",
      "invite.send_gift",
      "invite.pass_title",
      "invite.you_are_invited",
      "invite.companion_arrived",
      "invite.companion_lede",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    assert.equal(resolveTranslation("invite.event_details", "fr", dicts.fr), "Détails de l'événement");
    assert.equal(resolveTranslation("invite.memory_vault", "zh", dicts.zh), "记忆珍藏");
    assert.equal(resolveTranslation("invite.contact_organizer", "fr", dicts.fr), "Contacter l'organisateur");
  });

  it("localizes default gift copy, hero kickers, album, and Experience 3 admission chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      ...giftI18nKeys(),
      "invite.hero_boarding",
      "invite.album_scan_lens",
      "invite.ix3_admission_qr",
      "invite.ix3_when",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const wedding = getGiftCopy("WEDDING_GIFT");
    assert.equal(localizeGiftDefault(wedding.title, tFr), "Offrir un cadeau au couple");
    assert.equal(wedding.title, "Gift the Couple");
    const campaign = {
      title: "Gift the Couple",
      subtitle: "A custom host subtitle",
      description: wedding.description,
      ctaLabel: wedding.ctaLabel,
      amountPrompt: wedding.amountPrompt,
      messagePrompt: wedding.messagePrompt,
      thankYouTitle: wedding.thankYouTitle,
      thankYouMessage: wedding.thankYouMessage,
      privacyNote: wedding.privacyNote,
      closedReason: null,
    } as unknown as PublicGiftCampaignView;
    const localized = localizeGiftCampaign(campaign, tFr);
    assert.equal(localized.title, "Offrir un cadeau au couple");
    assert.equal(localized.subtitle, "A custom host subtitle");
    assert.equal(resolveTranslation("invite.hero_boarding", "zh", dicts.zh), "登机牌");
    assert.equal(resolveTranslation("invite.album_scan_lens", "fr", dicts.fr), "Scannez pour ouvrir l'objectif");
    assert.equal(resolveTranslation("invite.ix3_admission_qr", "zh", dicts.zh), "入场二维码");
  });

  it("localizes the live shared album, seating card, and remaining template chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "invite.album_use_lens",
      "invite.album_shared",
      "invite.album_lede_lens",
      ...seatingI18nKeys(),
      "invite.seraphine_hour_come",
      "invite.seraphine_glass_promise",
      "invite.seraphine_aria",
      "invite.passport_kicker",
      "invite.ix3_gift_note",
      "invite.event_day_today",
      "invite.event_day_companion",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    assert.equal(resolveTranslation("invite.album_use_lens", "fr", dicts.fr), "Utiliser l'objectif");
    assert.equal(resolveTranslation("invite.album_shared", "zh", dicts.zh), "共享相册");
    assert.equal(
      localizeSeatingHoldMessage("awaiting_rsvp", tFr),
      "Vos informations de placement seront disponibles après votre réponse à l'invitation."
    );
    assert.equal(resolveTranslation("invite.seraphine_hour_come", "fr", dicts.fr), "L'heure est venue");
    assert.equal(resolveTranslation("invite.seraphine_hour_come", "zh", dicts.zh), "时刻已到");
    assert.equal(resolveTranslation("invite.seraphine_glass_promise", "fr", dicts.fr), "Le verre garde notre promesse");
    assert.equal(resolveTranslation("invite.event_day_today", "fr", dicts.fr), "C'est le grand jour");
    assert.equal(
      resolveTranslation("invite.seat_arrived", "fr", dicts.fr, { arrived: 1, total: 4 }),
      "1 invités sur 4 sont arrivés"
    );
  });

  it("localizes Traditional Marriage, Aurelia, Experience 3, reveal, and guest Guide articles", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "invite.tm_continue",
      "invite.tm_kindly_respond",
      "invite.tm_reach_hosts",
      "invite.tm_gallery_title",
      "invite.gallery_tap_default",
      "invite.aurelia_view_lookbook",
      "invite.reveal_tap_gates",
      "invite.ix3_guest_journey",
      "invite.ix3_begins_in",
      "invite.qr_code_alt",
      "invite.opening_continue",
      "invite.classic_share_moment",
      "invite.tpl_request_pleasure",
      "invite.tpl_parents_happiness",
      "invite.tpl_join_wedding",
      "invite.tpl_cordially_invited",
      "invite.tpl_great_joy",
      "invite.tpl_soft_opening",
      "invite.tpl_celebration_marriage",
      "invite.tpl_invited_celebrate",
      "invite.tpl_executive_evening",
      "invite.tpl_commencement_invitation",
      "invite.tap_to_begin",
      "invite.tap_to_enter",
      "invite.tap_to_open_fashion",
      "invite.tap_seal_open",
      "invite.tap_and_couple",
      "invite.tap_in_memory",
      "invite.seal_tap_open",
      "invite.seal_tap_open_short",
      "invite.seal_open_aria",
      "invite.music_mute",
      "invite.music_unmute",
      "invite.music_play",
      "invite.music_pause",
      "invite.music_volume",
      "invite.at_time",
      "invite.rsvp_phone",
      "invite.aurelia_album_kicker",
      "invite.gift_qr_caption",
      "invite.custom_sample",
      ...ix3HeadingI18nKeys(),
      ...ix3DefaultI18nKeys(),
      ...allGuestArticleI18nKeys(),
      "guide.article_steps",
      "guide.video_production_required",
      "guide.prev_step",
      "guide.next_step",
      "guide.pause",
      "guide.play",
      "guide.replay",
      "guide.share",
      "guide.copy_link",
      "guide.copied",
      "guide.share_whatsapp",
      "guide.share_email",
      "guide.walkthrough_pending",
      "guide.qr_alt",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    assert.equal(resolveTranslation("invite.tm_continue", "fr", dicts.fr), "Continuez avec nous");
    assert.equal(resolveTranslation("invite.tm_gallery_title", "fr", dicts.fr), "Le couple");
    assert.equal(resolveTranslation("invite.ix3_guest_journey", "zh", dicts.zh), "宾客行程");
    assert.equal(localizeIx3Default("A soft gathering", tFr), "Un rassemblement tout en douceur");
    assert.equal(localizeIx3Default("TOGETHER WITH THEIR FAMILIES", tFr), "Ensemble avec leurs familles");
    assert.equal(localizeIx3Default("together with their families", tFr), "Ensemble avec leurs familles");
    assert.equal(localizeIx3Default("invite you to share this magical moment", tFr), "vous invitent à partager ce moment magique");
    assert.equal(localizeIx3Default("request the pleasure of your company", tFr), "sollicitent le plaisir de votre compagnie");
    assert.equal(localizeIx3Default("Host-edited intro", tFr), "Host-edited intro");
    assert.equal(localizeIx3Default("Host-edited kicker", tFr), "Host-edited kicker");
    assert.equal(resolveTranslation("invite.opening_continue", "fr", dicts.fr), "Continuer vers l'invitation");
    assert.equal(resolveTranslation("invite.opening_continue", "zh", dicts.zh), "继续查看请柬");
    assert.equal(resolveTranslation("invite.tap_to_begin", "fr", dicts.fr), "Touchez pour commencer");
    assert.equal(resolveTranslation("invite.tap_to_begin", "zh", dicts.zh), "点按开始");
    assert.equal(resolveTranslation("guest_article.open_your_invitation_title", "zh", dicts.zh), "打开您的请柬");
    const localized = localizeGuestGuideArticle(
      {
        slug: "open-your-invitation",
        title: "Open Your Invitation",
        summary: "Tap your link to see who invited you, when, and where.",
        steps: [{ title: "Tap the link", body: "Open it from WhatsApp, SMS, or email." }],
      },
      tFr
    );
    assert.equal(localized.title, "Ouvrir votre invitation");
    const edited = localizeGuestGuideArticle(
      {
        slug: "open-your-invitation",
        title: "Host-edited invitation guide",
        summary: "Tap your link to see who invited you, when, and where.",
        steps: [],
      },
      tFr
    );
    assert.equal(edited.title, "Host-edited invitation guide");
  });

  it("localizes remaining Guide chrome, FAQ, journeys, and guest search", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      ...guideChromeI18nKeys(),
      "guide.faq_create_q",
      "guide.feedback_helpful",
      "guide.empty_directory",
      "guide.start_guest_title",
      "guide.strip_lede",
      "guide.fab_learn",
      "guide.support_customer",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeGuideRoleLabel("GUEST", tFr), "Invité");
    assert.equal(localizeGuideRoleLabel("GUEST", tZh), "宾客");
    assert.equal(tFr("guide.faq_title"), "Questions fréquentes");
    assert.equal(tZh("guide.empty_matched"), "没有匹配的指南");
    const open = GUEST_QUICK_ACTIONS.find((action) => action.id === "open-invitation")!;
    assert.equal(localizeGuestQuickAction(open, tFr).label, "Ouvrir mon invitation");
    assert.equal(open.label, "Open My Invitation");
    const frenchHits = localizedGuestSearchSlugs(
      "ouvrir votre invitation",
      "fr",
      guideSearchTokens("ouvrir votre invitation")
    );
    assert.ok(frenchHits.includes("open-your-invitation"));
    const chineseHits = localizedGuestSearchSlugs("打开您的请柬", "zh", guideSearchTokens("打开您的请柬"));
    assert.ok(chineseHits.includes("open-your-invitation"));
    const frenchHow = localizedGuestSearchSlugs(
      "comment fonctionne celeventic",
      "fr",
      guideSearchTokens("comment fonctionne celeventic")
    );
    assert.ok(frenchHow.includes("how-celeventic-works"));
  });

  it("localizes remaining guest Guide articles, CeleYou help, assistant replies, and catalogue chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "guest_article.how_celeventic_works_title",
      "guest_article.open_a_celeyou_title",
      "guest_article.celepass_body",
      "celeyou.studio_wallet_title",
      "celeyou.guest_hold_body",
      "guide.asst_follow_steps",
      "catalog.filter_by",
      "ticketing.lib_all_collections",
      "flyer.use_template",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    const how = localizeGuestGuideArticle(
      {
        slug: "how-celeventic-works",
        title: "How Celeventic Works",
        summary:
          "Invite → RSVP → Admit → Guide → Celebrate → Remember, then the account products: CelePass, shop, CeleBusiness, CelePay, CelePocket, CeleFind, CeleMe, and CeleRewards.",
        body: "Celeventic is the operating system for celebrations and the account around them. Hosts design invitations and run the floor. Guests RSVP and enter with QR. Scanners admit online or offline. Event Guide keeps programme, seating, and menu close. CeleYou is the living identity card. CelePass holds tickets and venue seats. The shop can save an unpaid order. CeleBusiness, CelePay, CelePocket, CeleFind, CeleMe, and CeleRewards each have a guide, and each guide says what is not live yet.",
        steps: [],
      },
      tFr
    );
    assert.equal(how.title, "Comment fonctionne Celeventic");
    assert.equal(tZh("guest_article.how_celeventic_works_title"), "Celeventic 如何运作");
    assert.equal(tFr("celeyou.studio_wallet_title"), "Carte portefeuille");
    assert.equal(tZh("guide.asst_follow_steps"), "请按以下步骤操作：");
    assert.equal(tFr("catalog.filter_by"), "Filtrer par événement");
  });

  it("localizes remaining public organizer Guide articles, funeral pages, and public Guide search", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "guide_article.create_an_event_title",
      "guide_article.tickets_organizer_title",
      "guide_article.celeyou_body",
      "guide_article.scan_guest_step1_title",
      ...funeralPageI18nKeys(),
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    const create = localizeGuestGuideArticle(
      {
        slug: "create-an-event",
        title: "Create an Event",
        summary: "Start a new event workspace with type, details, and package.",
        steps: [{ title: "Open Create Event", body: "From the dashboard, choose Create Event." }],
      },
      tFr
    );
    assert.equal(create.title, "Créer un événement");
    const edited = localizeGuestGuideArticle(
      {
        slug: "create-an-event",
        title: "Host-edited create guide",
        summary: "Start a new event workspace with type, details, and package.",
        steps: [],
      },
      tFr
    );
    assert.equal(edited.title, "Host-edited create guide");
    const frenchCreate = localizedGuestSearchSlugs(
      "créer un événement",
      "fr",
      guideSearchTokens("créer un événement")
    );
    assert.ok(frenchCreate.includes("create-an-event"));
    const chineseCreate = localizedGuestSearchSlugs(
      "创建活动",
      "zh",
      guideSearchTokens("创建活动")
    );
    assert.ok(chineseCreate.includes("create-an-event"));
    assert.equal(tZh("guide_article.create_an_event_title"), "创建活动");
    const cover = localizeFuneralCoverDefaults(
      { eyebrow: "In Loving Memory", headline: "Kwame Mensah", subtitle: "Celebration of Life" },
      tFr
    );
    assert.equal(cover.eyebrow, "En mémoire affectueuse");
    assert.equal(cover.headline, "Kwame Mensah");
    const programme = localizeFuneralProgramme(
      buildFuneralProgramme(
        {
          title: "The Funeral",
          hostName: "Kwame Mensah",
          description: null,
          startDate: "",
          startDateRaw: "2026-09-25T00:00:00.000Z",
          venueName: "Presbyterian Church Sunyani Chiraa",
          landmark: null,
          mapsLink: null,
          contactPhone: null,
          dressCode: null,
        },
        formatInvitationDateParts("2026-09-25T00:00:00.000Z")
      ),
      tFr
    );
    assert.equal(programme[0]!.title, "Veillée funèbre");
    assert.match(programme[0]!.detail, /à partir de/);
    assert.equal(
      localizeFuneralProgramme(
        [
          {
            id: "custom",
            step: "01",
            title: "Family vigil",
            date: "Friday",
            place: "Home",
            detail: "Friday at Home",
          },
        ],
        tFr
      )[0]!.title,
      "Family vigil"
    );
    assert.equal(tFr("invite.rsvp_join_family"), "Rejoindrez-vous la famille ?");
    assert.equal(tZh("invite.funeral_laying"), "守灵");
  });

  it("localizes default place-card copy and the organiser place-card editor", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of placeCardI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizePlaceCardHeading("A place is reserved for you", tFr), "Une place vous est réservée");
    assert.equal(localizePlaceCardHeading("Host-edited heading", tFr), "Host-edited heading");
    assert.equal(localizePlaceCardRecipient("Invited Guest", tZh), "受邀宾客");
    assert.equal(localizePlaceCardAllowance("3 guests only", tFr), "3 invités seulement");
    assert.equal(localizePlaceCardPresetLabel("classic", tFr), "Classique");
    assert.equal(tZh("invite.place_editor_save"), "保存座位卡");
  });

  it("localizes invitation studio, store, and analytics hub chrome", () => {
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(tFr("dashboard.studio_generate"), "Générer l’invitation premium");
    assert.equal(tZh("dashboard.studio_existing"), "已有请柬");
    assert.equal(tFr("dashboard.store_title"), "Boutique d’invitations");
    assert.equal(tZh("dashboard.analytics_crm"), "宾客概览");
    assert.equal(tFr("dashboard.draft_clear"), "Effacer le brouillon");
    assert.equal(tZh("common.show"), "显示");
    const studio = readFileSync("src/app/dashboard/invitations/page.tsx", "utf8");
    const store = readFileSync("src/components/dashboard/my-invitations-panel.tsx", "utf8");
    const analytics = readFileSync("src/app/dashboard/invitation-analytics/invitation-analytics-client.tsx", "utf8");
    assert.match(studio, /dashboard\.studio_generate/);
    assert.doesNotMatch(studio, /Generate Premium Invitation/);
    assert.match(store, /dashboard\.store_title/);
    assert.doesNotMatch(store, /Invitation Store/);
    assert.match(analytics, /dashboard\.analytics_crm/);
    assert.doesNotMatch(analytics, /Guest CRM Overview/);
  });

  it("localizes Guest CRM page chrome and status filters", () => {
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string) => resolveTranslation(key, "fr", dicts.fr);
    const tZh = (key: string) => resolveTranslation(key, "zh", dicts.zh);
    assert.equal(tFr("dashboard.crm_title"), "CRM invités");
    assert.equal(tZh("dashboard.crm_export"), "下载出席回复名单");
    assert.equal(tFr("dashboard.crm_all_people"), "Toutes les personnes");
    const page = readFileSync("src/app/dashboard/guests/page.tsx", "utf8");
    assert.match(page, /dashboard\.crm_title/);
    assert.doesNotMatch(page, /Guest CRM</);
    assert.doesNotMatch(page, /Download RSVP list/);
  });

  it("localizes nested Guest CRM create, search, card, and import chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of guestCrmNestedI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeDescribeAllowance(2, tFr), "Admet 2 personnes");
    assert.equal(localizeAllowanceHint("Reads as a couple, so this admits two.", tZh), "识别为情侣，因此可入场两人。");
    assert.equal(localizeAllowanceHint("Host-authored hint", tFr), "Host-authored hint");
    assert.equal(localizePartyTypeLabel("COUPLE", tFr), "Couple");
    const create = readFileSync("src/components/guest-search/quick-create-card.tsx", "utf8");
    const search = readFileSync("src/components/guest-search/smart-guest-search.tsx", "utf8");
    const card = readFileSync("src/components/guest-search/guest-result-card.tsx", "utf8");
    const importPage = readFileSync("src/app/dashboard/guests/import/page.tsx", "utf8");
    assert.match(create, /dashboard\.crm_add_guest/);
    assert.doesNotMatch(create, /> Add Guest</);
    assert.match(search, /dashboard\.crm_search_placeholder/);
    assert.doesNotMatch(search, /Search guests/);
    assert.match(card, /dashboard\.crm_reset_invite/);
    assert.doesNotMatch(card, /Reset invitation/);
    assert.match(importPage, /dashboard\.crm_import_title/);
    assert.doesNotMatch(importPage, /Bulk guest import/);
  });

  it("localizes Missing QR audit, bulk-import wizard, and vendor pass chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      ...guestOpsI18nKeys(),
      "dashboard.audit_lede",
      "dashboard.imp_add_guests",
      "dashboard.imp_preview",
      "dashboard.vp_heading",
      "dashboard.vp_create",
      "dashboard.gp_create",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeAuditBadge("Missing QR", tFr), "QR manquant");
    assert.equal(localizeAuditBadge("Complete", tZh), "已完成");
    assert.equal(localizeImportStatus("NEEDS_REVIEW", tFr), "À revoir");
    assert.equal(localizeVendorTypeLabel("MUSICAL_BAND", "Musical Band", tZh), "乐队");
    assert.equal(localizeVendorTypeLabel("MUSICAL_BAND", "House Band", tFr), "House Band");
    assert.equal(localizeVendorAccessLabel("Unlimited re-entry", tFr), "Réentrée illimitée");
    assert.equal(
      localizeImportRequestError("Could not reach the server.", tZh),
      "无法连接服务器。"
    );
    const audit = readFileSync("src/components/guest-search/admission-identity-audit-panel.tsx", "utf8");
    const wizard = readFileSync("src/components/guest-import/bulk-import-wizard.tsx", "utf8");
    const vendor = readFileSync("src/components/vendor-pass/vendor-team-passes-panel.tsx", "utf8");
    const mapping = readFileSync("src/components/guest-import/column-mapping-panel.tsx", "utf8");
    assert.match(audit, /dashboard\.audit_lede/);
    assert.match(audit, /badgeTone\(b\)/);
    assert.doesNotMatch(audit, /Missing QR &amp; Codes/);
    assert.doesNotMatch(audit, /Complete identity/);
    assert.match(wizard, /dashboard\.imp_add_guests/);
    assert.match(wizard, /dashboard\.imp_preview/);
    assert.doesNotMatch(wizard, /Paste names, one per line/);
    assert.doesNotMatch(wizard, /Create invitations/);
    assert.match(vendor, /dashboard\.vp_heading/);
    assert.match(vendor, /dashboard\.vp_create/);
    assert.doesNotMatch(vendor, /Vendor &amp; Team Passes/);
    assert.doesNotMatch(vendor, />Pass title</);
    assert.match(mapping, /dashboard\.imp_map_title/);
    assert.doesNotMatch(mapping, /Match your columns/);
  });

  it("localizes vendor public pass, issue messages, events list, and admin Guide article", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "dashboard.vp_public_kicker",
      "dashboard.vp_download_card",
      "dashboard.vp_incomplete",
      "dashboard.imp_issue_missing_name",
      "dashboard.audit_hint_dup_code",
      "dashboard.events_title",
      "guide_article.admin_guide_manager_title",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeVendorZone("Main Entrance", tFr), "Entrée principale");
    assert.equal(
      localizeAuditHint(
        "Possible duplicate because another invitation on this event uses the same admission number.",
        tZh
      ),
      "可能重复：本活动另一份请柬使用了相同入场编号。"
    );
    assert.equal(
      localizeImportIssueMessage("A guest name is required. Add a name or remove this row.", tFr),
      "Un nom d’invité est requis. Ajoutez un nom ou retirez cette ligne."
    );
    assert.equal(localizeEventTypeLabel("WEDDING", "Wedding", tZh), "婚礼");
    assert.equal(localizeEventTypeLabel("HOUSE_FEST", "House Fest", tFr), "House Fest");
    const admin = localizeGuestGuideArticle(
      {
        slug: "admin-guide-manager",
        title: "Managing Celeventic Guide (Admin)",
        summary: "Publish, feature, and archive Learn Celeventic tutorials.",
        steps: [
          { title: "Open /admin/guides", body: "Create or edit tutorials." },
          { title: "Set visibility", body: "Draft, publish, or archive." },
          { title: "Never expose admin guides", body: "Public /guide filters adminOnly server-side." },
        ],
      },
      tFr
    );
    assert.equal(admin.title, "Gérer le Guide Celeventic (Admin)");
    const card = readFileSync("src/components/vendor-pass/vendor-pass-card.tsx", "utf8");
    const actions = readFileSync("src/components/vendor-pass/vendor-pass-public-actions.tsx", "utf8");
    const preview = readFileSync("src/components/guest-import/import-preview-table.tsx", "utf8");
    const audit = readFileSync("src/components/guest-search/admission-identity-audit-panel.tsx", "utf8");
    const events = readFileSync("src/app/dashboard/events/events-client.tsx", "utf8");
    assert.match(card, /dashboard\.vp_public_kicker/);
    assert.doesNotMatch(card, /Vendor & Team Access/);
    assert.match(actions, /dashboard\.vp_download_card/);
    assert.doesNotMatch(actions, /Download access card/);
    assert.match(preview, /localizeImportIssueMessage/);
    assert.match(audit, /localizeAuditHint/);
    assert.match(events, /dashboard\.events_title/);
    assert.doesNotMatch(events, /My Events/);
  });

  it("localizes the Create Event wizard chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [
      "dashboard.create_title",
      "dashboard.create_submit",
      "dashboard.create_err_type",
      "dashboard.create_host_couple",
    ]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeCreateHostLabel("Couple", tFr), "Couple");
    assert.equal(localizeCreateHostLabel("Family", tZh), "家庭");
    assert.equal(localizeCreateHostLabel("House Host", tFr), "House Host");
    const create = readFileSync("src/app/dashboard/events/create/page.tsx", "utf8");
    assert.match(create, /dashboard\.create_title/);
    assert.match(create, /dashboard\.create_submit/);
    assert.doesNotMatch(create, />Create Event</);
    assert.doesNotMatch(create, /Create Event Workspace/);
    assert.doesNotMatch(create, /Select an event type/);
  });

  it("localizes getting started, venues, wallet, workspace, tickets manage, and admin Guide CMS chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(
      localizeOnboardingIntentCopy("host", "primaryCta", "Create my first event", tFr),
      "Créer mon premier événement"
    );
    assert.equal(
      localizeOnboardingIntentCopy("guest", "title", "I was invited", tZh),
      "我收到了邀请"
    );
    assert.equal(
      localizeOnboardingIntentCopy("host", "title", "Custom host title", tFr),
      "Custom host title"
    );
    const start = readFileSync("src/app/dashboard/getting-started/page.tsx", "utf8");
    const venues = readFileSync("src/app/dashboard/venues/page.tsx", "utf8");
    const wallet = readFileSync("src/app/dashboard/wallet/page.tsx", "utf8");
    const workspace = readFileSync("src/app/dashboard/workspace/page.tsx", "utf8");
    const tickets = readFileSync("src/app/dashboard/tickets/manage/page.tsx", "utf8");
    const adminGuides = readFileSync("src/app/admin/guides/admin-guides-client.tsx", "utf8");
    assert.match(start, /dashboard\.start_welcome/);
    assert.doesNotMatch(start, /You are in/);
    assert.doesNotMatch(start, /Create the event/);
    assert.match(venues, /dashboard\.venues_title/);
    assert.doesNotMatch(venues, /Venue Marketplace/);
    assert.match(wallet, /dashboard\.wallet_title/);
    assert.doesNotMatch(wallet, /Event Wallet/);
    assert.match(workspace, /dashboard\.workspace_banner/);
    assert.doesNotMatch(workspace, /Back to Home/);
    assert.match(tickets, /dashboard\.tickets_manage_title/);
    assert.doesNotMatch(tickets, /Manage ticketing/);
    assert.match(adminGuides, /dashboard\.admin_guides_title/);
    assert.doesNotMatch(adminGuides, /Filter guides/);
  });

  it("localizes ticketing studio internals, leftover QR admission chrome, and organizers search", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeTicketTypeLabel("FREE", "Free", tFr), "Gratuit");
    assert.equal(localizeTicketTypeLabel("GROUP", "Group", tZh), "团体");
    assert.equal(localizeTicketTypeLabel("CUSTOM", "House Pass", tFr), "House Pass");
    assert.equal(tFr("dashboard.tix_price_ghs"), "Prix (GHS)");
    assert.equal(tZh("dashboard.org_title"), "寻找主办方");
    assert.equal(tFr("qr_admission.qr_live_scans"), "Scans en direct");
    const studio = readFileSync("src/components/dashboard/ticketing-studio-client.tsx", "utf8");
    const qr = readFileSync("src/app/dashboard/qr-admission/qr-admission-client.tsx", "utf8");
    const organizers = readFileSync("src/app/dashboard/organizers/page.tsx", "utf8");
    assert.match(studio, /dashboard\.tix_create_type/);
    assert.match(studio, /localizeTicketTypeLabel/);
    assert.doesNotMatch(studio, />Create ticket type</);
    assert.doesNotMatch(studio, /Copy sales link/);
    assert.doesNotMatch(studio, /TICKET_TYPES\.map\(\(t\)/);
    assert.match(qr, /qr_admission\.qr_live_scans/);
    assert.match(qr, /qr_admission\.qr_scanner_title/);
    assert.doesNotMatch(qr, />Live scans</);
    assert.doesNotMatch(qr, /Admission scanner/);
    assert.doesNotMatch(qr, /Upload QR image/);
    assert.match(organizers, /dashboard\.org_title/);
    assert.doesNotMatch(organizers, /Find an Organizer/);
    assert.doesNotMatch(organizers, /View profile/);
  });

  it("localizes commerce store and catalog chrome, CeleBusiness leftover labels, and admin Guide edit/coverage", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(tFr("dashboard.mkt_sandbox_title"), "Ventes bac à sable");
    assert.equal(tZh("dashboard.mkt_price_ghs"), "价格（GHS）");
    assert.equal(localizeBookingStatus("IN_PROGRESS", tFr), "En cours");
    assert.equal(localizeBookingStatus("CUSTOM", tZh), "CUSTOM");
    assert.equal(localizeAdminGuideStatus("DRAFT", tFr), "Brouillon");
    assert.equal(localizeCoverageStatus("MISSING", tZh), "缺失");
    const store = readFileSync("src/app/dashboard/commerce/store/page.tsx", "utf8");
    const storeClient = readFileSync("src/app/dashboard/commerce/store/merchant-store-client.tsx", "utf8");
    const catalogPage = readFileSync("src/app/dashboard/commerce/catalog/page.tsx", "utf8");
    const catalogClient = readFileSync("src/app/dashboard/commerce/catalog/catalog-manager-client.tsx", "utf8");
    const celebusiness = readFileSync("src/app/dashboard/celebusiness/page.tsx", "utf8");
    const celemarketWorkspace = readFileSync("src/components/celemarket/workspace-client.tsx", "utf8");
    const adminEdit = readFileSync("src/app/admin/guides/[id]/page.tsx", "utf8");
    const coverage = readFileSync("src/app/admin/guides/coverage/page.tsx", "utf8");
    assert.match(store, /dashboard\.mkt_sandbox_title/);
    assert.doesNotMatch(store, /Sandbox sales/);
    assert.doesNotMatch(store, /Merchant storefront/);
    assert.match(storeClient, /dashboard\.mkt_register/);
    assert.doesNotMatch(storeClient, /Register merchant/);
    assert.match(catalogPage, /dashboard\.mkt_catalog_title/);
    assert.doesNotMatch(catalogPage, /Product catalog/);
    assert.match(catalogClient, /dashboard\.mkt_price_ghs/);
    assert.doesNotMatch(catalogClient, /Create draft product/);
    assert.match(celebusiness, /redirect\("\/dashboard\/celemarket"\)/);
    assert.doesNotMatch(celebusiness, /dashboard\.biz_kicker/);
    assert.match(celemarketWorkspace, /celemarketCopy\("workspace"/);
    assert.doesNotMatch(celemarketWorkspace, /Vendor operations/);
    assert.match(adminEdit, /dashboard\.admin_guide_edit_title/);
    assert.doesNotMatch(adminEdit, /Edit guide/);
    assert.match(coverage, /dashboard\.admin_cov_title/);
    assert.doesNotMatch(coverage, /Guide coverage/);
    assert.doesNotMatch(coverage, /VIDEO PRODUCTION REQUIRED/);
  });

  it("localizes nested QR admission panels and leftover admin Guide list chrome", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(tFr("qr_admission.pack_title"), "Pack porte hors ligne");
    assert.equal(tZh("qr_admission.set_title"), "入场设置");
    assert.equal(tFr("qr_admission.review_title"), "Scans en attente d’examen");
    assert.equal(localizeAdminGuideStatus("PUBLISHED", tFr), "Publié");
    assert.equal(localizeAdminGuideStatus("ARCHIVED", tZh), "已归档");
    const pack = readFileSync("src/components/admission/offline-gate-pack.tsx", "utf8");
    const settings = readFileSync("src/components/admission/admission-settings-panel.tsx", "utf8");
    const review = readFileSync("src/components/admission/admission-conflict-review.tsx", "utf8");
    const adminGuides = readFileSync("src/app/admin/guides/admin-guides-client.tsx", "utf8");
    assert.match(pack, /qr_admission\.pack_title/);
    assert.doesNotMatch(pack, /Offline gate pack/);
    assert.doesNotMatch(pack, /Download pack/);
    assert.match(settings, /qr_admission\.set_title/);
    assert.doesNotMatch(settings, />Admission settings</);
    assert.doesNotMatch(settings, /Save settings/);
    assert.match(review, /qr_admission\.review_title/);
    assert.doesNotMatch(review, /Scans waiting for review/);
    assert.match(adminGuides, /localizeAdminGuideStatus/);
    assert.match(adminGuides, /localizeGuideRoleLabel/);
    assert.doesNotMatch(adminGuides, />DRAFT</);
    assert.doesNotMatch(adminGuides, /The guide directory could not be loaded/);
  });

  it("localizes event overview chrome, workspace module labels, and QR branding", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeWorkspaceLabel("Wedding Overview", tFr), "Aperçu du mariage");
    assert.equal(localizeWorkspaceLabel("QR Attendance", tZh), "二维码签到");
    assert.equal(localizeWorkspaceLabel("Host-authored module", tFr), "Host-authored module");
    assert.equal(tFr("dashboard.evt_stats"), "Statistiques");
    assert.equal(tZh("dashboard.evt_qr_logo"), "二维码中心标志");
    const overview = readFileSync("src/components/events/event-overview-client.tsx", "utf8");
    const page = readFileSync("src/app/dashboard/events/[id]/page.tsx", "utf8");
    const editor = readFileSync("src/components/events/event-info-editor.tsx", "utf8");
    const branding = readFileSync("src/components/events/event-qr-branding.tsx", "utf8");
    const size = readFileSync("src/components/qr/qr-logo-size-control.tsx", "utf8");
    assert.match(overview, /localizeWorkspaceLabel/);
    assert.doesNotMatch(overview, /modules in your workspace/);
    assert.doesNotMatch(overview, /Announce on the public billboard/);
    assert.match(page, /dashboard\.evt_stats/);
    assert.doesNotMatch(page, />Stats</);
    assert.match(editor, /dashboard\.evt_edit/);
    assert.doesNotMatch(editor, /Edit event info/);
    assert.match(branding, /dashboard\.evt_qr_logo/);
    assert.doesNotMatch(branding, /QR Center Logo/);
    assert.match(size, /dashboard\.evt_qr_size/);
    assert.doesNotMatch(size, /Logo size/);
  });

  it("localizes vendor signup, CelePocket calendar, venue layouts, leftover QR, and the entry-pass gate", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of [...organizerChromeI18nKeys(), ...admissionChromeI18nKeys()]) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeVendorSignupType("freelancer", "Freelancer", tFr), "Indépendant");
    assert.equal(localizeVendorSignupType("custom-type", "Host type", tFr), "Host type");
    assert.equal(localizeVenueKind("THEATRE", tZh), "剧院");
    assert.equal(localizeCalendarAccountStatus("DISCONNECTED", tFr), "DÉCONNECTÉ");
    assert.equal(localizeCalendarAccountStatus("CONNECTED", tZh), "已连接");
    assert.equal(localizeInspirationSeed("premium-modern", tFr), "premium-moderne");
    assert.equal(
      localizeInspirationSeed("Video sample works best as a cinematic background loop", tZh),
      "视频样稿最适合用作循环电影背景"
    );
    assert.equal(localizeInspirationSeed("Host-authored mood", tFr), "Host-authored mood");
    assert.equal(
      localizeAdmissionChromeMessage("This pass has expired.", tFr),
      "Ce pass a expiré."
    );
    assert.equal(
      localizeAdmissionChromeMessage("Host-authored gate note", tZh),
      "Host-authored gate note"
    );
    assert.match(
      localizeAdmissionChromeMessage(
        "This invitation admits 3. 2 places are still open, how many are arriving now?",
        tZh
      ),
      /仍有 2 个名额/
    );
    const signup = readFileSync("src/app/dashboard/vendor-portal/signup/page.tsx", "utf8");
    const calendar = readFileSync("src/app/dashboard/celepocket/calendar/calendar-client.tsx", "utf8");
    const calendarPage = readFileSync("src/app/dashboard/celepocket/calendar/page.tsx", "utf8");
    const venues = readFileSync("src/app/dashboard/ticketing/venues/venue-layouts-client.tsx", "utf8");
    const venuePage = readFileSync("src/app/dashboard/ticketing/venues/page.tsx", "utf8");
    const seatMap = readFileSync("src/app/dashboard/ticketing/venues/layouts/[layoutId]/seat-map-client.tsx", "utf8");
    const qr = readFileSync("src/app/dashboard/qr/page.tsx", "utf8");
    const gate = readFileSync("src/components/admission/entry-pass-gate.tsx", "utf8");
    const prompt = readFileSync("src/components/admission/admission-scan-prompt.tsx", "utf8");
    const feedback = readFileSync("src/components/qr/admission-scan-feedback.tsx", "utf8");
    const insights = readFileSync("src/components/invitation/inspiration-insights.tsx", "utf8");
    assert.match(signup, /dashboard\.vos_join/);
    assert.doesNotMatch(signup, /Join VendorOS/);
    assert.match(calendar, /dashboard\.pkt_cal_new/);
    assert.doesNotMatch(calendar, /New appointment title/);
    assert.match(calendar, /Africa\/Accra/);
    assert.match(calendarPage, /never simulated|pkt_cal_lede/);
    assert.doesNotMatch(calendarPage, /never simulated/);
    assert.match(venues, /dashboard\.tix_create_layout/);
    assert.doesNotMatch(venues, /Create draft layout/);
    assert.match(venuePage, /dashboard\.tix_venues_title/);
    assert.doesNotMatch(venuePage, /Venue layouts/);
    assert.match(seatMap, /dashboard\.tix_hold_note/);
    assert.doesNotMatch(seatMap, /This screen does not take payment/);
    assert.match(qr, /qr_admission\.gate_title/);
    assert.doesNotMatch(qr, /Gate verify & offline pack/);
    assert.match(gate, /qr_admission\.epg_title/);
    assert.doesNotMatch(gate, /Guest Entry Pass gate/);
    assert.match(prompt, /qr_admission\.prompt_qty_guest/);
    assert.doesNotMatch(prompt, /Choose how many to admit/);
    assert.match(feedback, /qr_admission\.fb_notified/);
    assert.doesNotMatch(feedback, /Organiser notified/);
    assert.match(insights, /localizeInspirationSeed/);
    assert.match(signup, /host-authored|businessName/);
  });

  it("localizes Event Intelligence, Discovery, Notifications, Vendor Marketplace, and Design Studio hub", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeVendorCategory("Catering", tFr), "Traiteur");
    assert.equal(localizeVendorCategory("Host category", tZh), "Host category");
    assert.equal(tZh("dashboard.plan_title"), "活动智能");
    assert.equal(tFr("dashboard.disc_title"), "Découverte d’événements");
    assert.match(tZh("dashboard.plan_budget"), /GHS/);
    const planner = readFileSync("src/app/dashboard/ai-planner/page.tsx", "utf8");
    const discovery = readFileSync("src/app/dashboard/discovery/page.tsx", "utf8");
    const notifications = readFileSync("src/app/dashboard/notifications/page.tsx", "utf8");
    const vendors = readFileSync("src/app/dashboard/vendors/page.tsx", "utf8");
    const studio = readFileSync("src/app/dashboard/design-studio/page.tsx", "utf8");
    assert.match(planner, /dashboard\.plan_title/);
    assert.doesNotMatch(planner, /Event Intelligence/);
    assert.match(planner, /GHS/);
    assert.match(discovery, /dashboard\.disc_title/);
    assert.doesNotMatch(discovery, /Event Discovery/);
    assert.match(discovery, /Accra/);
    assert.match(notifications, /dashboard\.note_title/);
    assert.doesNotMatch(notifications, />Notifications</);
    assert.match(notifications, /n\.title/);
    assert.match(vendors, /dashboard\.mktp_title/);
    assert.doesNotMatch(vendors, /Vendor Marketplace/);
    assert.match(vendors, /v\.businessName/);
    assert.match(studio, /dashboard\.dst_title/);
    assert.doesNotMatch(studio, /Design Studio/);
  });

  it("localizes Vendor Portal chrome without rewriting host-authored names", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(tZh("dashboard.vpo_heading"), "供应商门户");
    assert.equal(tFr("dashboard.vpo_heading"), "Portail prestataire");
    assert.equal(tZh("dashboard.vp_title"), "通行证标题");
    assert.equal(localizeVendorLeadStatus("NEW", tFr), "NOUVEAU");
    assert.equal(localizeVendorQuoteStatus("SENT", tZh), "已发送");
    assert.equal(localizeVendorLeadStatus("HOST_STATUS", tFr), "HOST_STATUS");
    assert.match(tZh("dashboard.vp_amount"), /GHS/);
    const portal = readFileSync("src/app/dashboard/vendor-portal/vendor-portal-client.tsx", "utf8");
    const portalPage = readFileSync("src/app/dashboard/vendor-portal/page.tsx", "utf8");
    assert.match(portal, /dashboard\.vpo_heading/);
    assert.doesNotMatch(portal, /Vendor Portal/);
    assert.doesNotMatch(portal, /Get Started Free/);
    assert.match(portal, /dashboard\.vp_amount/);
    assert.match(portal, /vendor\.businessName/);
    assert.match(portal, /Service quote/);
    assert.match(portalPage, /dashboard\.vpo_loading/);
    assert.doesNotMatch(portalPage, /Loading\.\.\./);
  });

  it("localizes campaigns, contributions, bookings, seating chrome, settings tabs, and QR hub", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeCampaignStatus("SENT", tFr), "ENVOYÉ");
    assert.equal(localizeCampaignStatus("HOST_STATUS", tZh), "HOST_STATUS");
    assert.equal(localizeQrHubKind("GIFT", tZh), "礼物");
    assert.equal(localizeQrHubKind("HOST_KIND", tFr), "HOST_KIND");
    assert.match(tZh("dashboard.contrib_amount"), /GHS/);
    assert.match(tFr("dashboard.camp_cost", { amount: "GHS 1.00" }), /GHS/);
    const campaigns = readFileSync("src/app/dashboard/campaigns/page.tsx", "utf8");
    const contributions = readFileSync("src/app/dashboard/contributions/page.tsx", "utf8");
    const bookings = readFileSync("src/app/dashboard/bookings/organizer-bookings-client.tsx", "utf8");
    const seating = readFileSync("src/app/dashboard/seating/page.tsx", "utf8");
    const studio = readFileSync("src/components/seating/seating-studio-client.tsx", "utf8");
    const tabs = readFileSync("src/components/settings/settings-tabs.tsx", "utf8");
    const hub = readFileSync("src/components/settings/settings-hub-client.tsx", "utf8");
    const qr = readFileSync("src/app/dashboard/qr-hub/qr-hub-client.tsx", "utf8");
    assert.match(campaigns, /dashboard\.camp_title/);
    assert.doesNotMatch(campaigns, /Communication Hub/);
    assert.match(campaigns, /c\.name/);
    assert.match(contributions, /dashboard\.contrib_title/);
    assert.doesNotMatch(contributions, /Contribution Engine/);
    assert.match(contributions, /c\.contributor/);
    assert.match(contributions, /GHS/);
    assert.match(bookings, /dashboard\.book_title/);
    assert.doesNotMatch(bookings, /Vendor Bookings/);
    assert.match(seating, /dashboard\.seat_select/);
    assert.doesNotMatch(seating, /Select an event to open Celeventic Seating Studio/);
    assert.match(studio, /dashboard\.seat_kicker/);
    assert.doesNotMatch(studio, /Opening Seating Studio/);
    assert.match(tabs, /dashboard\.set_tab_account/);
    assert.doesNotMatch(tabs, /Profile & contact/);
    assert.match(hub, /dashboard\.set_page_title/);
    assert.doesNotMatch(hub, /title=\{isBilling \? \"Billing\" : \"Settings\"\}/);
    assert.match(qr, /dashboard\.qrh_title/);
    assert.doesNotMatch(qr, /Event QR & Pass Hub/);
    assert.match(qr, /pass\.displayName/);
  });

  it("localizes settings section forms, seating studio chrome, quotes, gifts, and QR hub seeds", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeSettingsRole("ORGANIZER", tFr), "Organisateur");
    assert.equal(localizeSettingsRole("HOST_ROLE", tZh), "Host Role");
    assert.equal(localizeQrHubSeed("Memory Upload", tZh), "回忆上传");
    assert.equal(localizeQrHubSeed("Host campaign title", tFr), "Host campaign title");
    assert.equal(localizeQrHubStatus("NOT_CONFIGURED", tFr), "NON CONFIGURÉ");
    assert.equal(localizeGiftWalletType("FUNERAL_SUPPORT", tZh), "丧礼支持");
    assert.match(tFr("dashboard.setf_ghs_event", { price: 50 }), /GHS/);
    assert.match(tZh("dashboard.giftw_min", { currency: "GHS" }), /GHS/);
    const hub = readFileSync("src/components/settings/settings-hub-client.tsx", "utf8");
    const twoFactor = readFileSync("src/components/settings/two-factor-settings.tsx", "utf8");
    const studio = readFileSync("src/components/seating/seating-studio-client.tsx", "utf8");
    const quotes = readFileSync("src/app/dashboard/quotes/organizer-quotes-client.tsx", "utf8");
    const gifts = readFileSync("src/components/gifts/gift-wallet-client.tsx", "utf8");
    const messages = readFileSync("src/app/dashboard/messages/page.tsx", "utf8");
    const qr = readFileSync("src/app/dashboard/qr-hub/qr-hub-client.tsx", "utf8");
    assert.match(hub, /dashboard\.setf_acct_title/);
    assert.doesNotMatch(hub, /Account profile/);
    assert.match(hub, /org\.name/);
    assert.match(hub, /dashboard\.setf_ghs_event/);
    assert.match(hub, /payment\.currency/);
    assert.match(twoFactor, /dashboard\.setf_2fa_title/);
    assert.doesNotMatch(twoFactor, /Two-factor authentication/);
    assert.match(studio, /dashboard\.seat_save_draft/);
    assert.doesNotMatch(studio, /Save Draft/);
    assert.match(studio, /seatingPlanDefaultName/);
    assert.match(quotes, /dashboard\.quote_title/);
    assert.doesNotMatch(quotes, /Quote Requests/);
    assert.match(quotes, /q\.vendor\?\.businessName/);
    assert.match(quotes, /GHS/);
    assert.match(gifts, /dashboard\.giftw_title/);
    assert.doesNotMatch(gifts, />Gift Wallet</);
    assert.match(gifts, /tx\.guestName/);
    assert.match(gifts, /campaign\.currency/);
    assert.match(gifts, /manual payouts|giftw_wd_lede/);
    assert.match(messages, /dashboard\.msg_loading/);
    assert.doesNotMatch(messages, /Loading messages/);
    assert.match(qr, /localizeQrHubSeed/);
    assert.match(qr, /localizeQrHubStatus/);
    assert.match(qr, /pass\.displayName/);
  });

  it("localizes seating inspector chrome, CeleYou username settings, cinematic taglines, and localized dashboard wrappers", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(
      localizeCinematicTagline("Gold light into embossed emerald wax seal. Press to open", tFr),
      "Lumière dorée vers un sceau de cire émeraude en relief. Appuyez pour ouvrir"
    );
    assert.equal(
      localizeCinematicTagline("Host-authored cinematic line", tZh),
      "Host-authored cinematic line"
    );
    assert.equal(localizeCeleYouUsernameCopy("That username is reserved.", tZh), "该用户名已保留。");
    assert.equal(localizeSeatingZoneName("Family", tFr), "Famille");
    assert.equal(localizeSeatingZoneName("Host zone", tFr), "Host zone");
    assert.match(
      localizeSeatingSuggestionReason("Table 4 has 3 adjacent seats available (1, 2, 3).", tFr),
      /places adjacentes/
    );
    assert.match(
      localizeSeatingConflictText('Guest assignment references missing table "Table 9".', tZh),
      /桌子/
    );
    const studio = readFileSync("src/components/seating/seating-studio-client.tsx", "utf8");
    const zones = readFileSync("src/components/seating/zone-manager.tsx", "utf8");
    const inspector = readFileSync("src/components/seating/table-inspector.tsx", "utf8");
    const venue = readFileSync("src/components/seating/venue-feature-inspector.tsx", "utf8");
    const username = readFileSync("src/components/digital-business-card/celeyou-username-settings.tsx", "utf8");
    const usernameField = readFileSync("src/components/digital-business-card/celeyou-username-field.tsx", "utf8");
    const gifts = readFileSync("src/app/dashboard/gifts/page.tsx", "utf8");
    const quotes = readFileSync("src/app/dashboard/quotes/page.tsx", "utf8");
    const settings = readFileSync("src/app/dashboard/settings/page.tsx", "utf8");
    const catalogGrid = readFileSync("src/components/invitation/live-template-catalog-grid.tsx", "utf8");
    assert.match(studio, /dashboard\.seat_plan_name/);
    assert.doesNotMatch(studio, /Plan name/);
    assert.match(studio, /dashboard\.seat_venue_features/);
    assert.doesNotMatch(studio, /Venue features/);
    assert.match(studio, /dashboard\.seat_smart/);
    assert.doesNotMatch(studio, /Smart suggestions/);
    assert.match(studio, /dashboard\.seat_conflicts/);
    assert.match(studio, /seatingPlanDefaultName/);
    assert.match(studio, /localizeSeatingConflictText/);
    assert.match(zones, /dashboard\.zone_name/);
    assert.doesNotMatch(zones, /Zone name/);
    assert.match(inspector, /dashboard\.insp_table_name/);
    assert.doesNotMatch(inspector, /Table name/);
    assert.match(venue, /dashboard\.vf_title/);
    assert.doesNotMatch(venue, />Venue feature</);
    assert.match(username, /dashboard\.cyu_title/);
    assert.doesNotMatch(username, /CeleYou username/);
    assert.match(username, /card\.displayName/);
    assert.match(usernameField, /dashboard\.cyu_username/);
    assert.match(gifts, /dashboardPageMetadata/);
    assert.match(gifts, /dashboard\.giftw_title/);
    assert.match(quotes, /dashboardPageMetadata/);
    assert.match(settings, /dashboardPageMetadata/);
    assert.match(catalogGrid, /localizeCinematicTagline/);
  });

  it("localizes Flyer Studio chrome and keeps host-authored design names", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of organizerChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeFlyerType("POSTER", tFr), "AFFICHE");
    assert.equal(localizeFlyerType("CUSTOM_WRAP", tZh), "CUSTOM WRAP");
    assert.equal(localizeFlyerStatus("PUBLISHED", tZh), "已发布");
    assert.equal(localizeFlyerStatus("ARCHIVED", tFr), "ARCHIVED");
    const flyer = readFileSync("src/components/dashboard/flyer-studio-client.tsx", "utf8");
    assert.match(flyer, /flyer\.title/);
    assert.doesNotMatch(flyer, />Flyer Studio</);
    assert.match(flyer, /flyer\.blank/);
    assert.doesNotMatch(flyer, /Blank design/);
    assert.match(flyer, /flyer\.use_template/);
    assert.match(flyer, /templates\.map\(\(template\)/);
    assert.match(flyer, /design\.name/);
    assert.match(flyer, /template\.name/);
    assert.match(flyer, /localizeFlyerType/);
    assert.match(flyer, /localizeFlyerStatus/);
  });

  it("localizes Invitation Studio editor chrome and keeps host-authored scene copy", () => {
    const catalog = new Map(
      DEFAULT_TRANSLATIONS.map((row) => [`${row.namespace}.${row.key}`, row])
    );
    for (const key of studioChromeI18nKeys()) {
      const row = catalog.get(key);
      assert.ok(row, `missing catalog row for ${key}`);
      assert.ok(row.frValue.trim().length > 0);
      assert.ok(ZH_MESSAGES[key]?.trim(), `missing zh copy for ${key}`);
    }
    const dicts = buildStaticMessageDictionaries();
    const tFr = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "fr", dicts.fr, params);
    const tZh = (key: string, params?: Record<string, string | number>) =>
      resolveTranslation(key, "zh", dicts.zh, params);
    assert.equal(localizeHubTabLabel("Gallery", tFr), "Galerie");
    assert.equal(localizeHubTabLabel("Custom host scene", tZh), "Custom host scene");
    assert.equal(localizeStudioSceneTitle("Invitation (copy)", tFr), "Invitation (copie)");
    assert.equal(localizeStudioSceneTitle("Ama's letter (copy)", tZh), "Ama's letter (copy)");
    assert.equal(localizePublishCheckLabel("Event title", tZh), "活动标题");
    assert.equal(
      localizePublishCheckDetail("Ama Mensah", tFr),
      "Ama Mensah"
    );
    assert.equal(
      localizePublishCheckDetail("2 gallery photos", tFr),
      "2 photos de galerie"
    );
    const page = readFileSync("src/app/invitations/create/[orderId]/studio/page.tsx", "utf8");
    const hub = readFileSync("src/components/invitation-studio/invitation-studio-hub.tsx", "utf8");
    const toolbar = readFileSync("src/components/invitation-studio/studio-toolbar.tsx", "utf8");
    const scenes = readFileSync("src/components/invitation-studio/studio-scenes-panel.tsx", "utf8");
    const checklist = readFileSync("src/components/invitation-studio/studio-publish-checklist.tsx", "utf8");
    assert.match(page, /istudio\.title/);
    assert.doesNotMatch(page, /Invitation Studio/);
    assert.doesNotMatch(page, /Preview & Publish/);
    assert.match(hub, /istudio\.theme_studio/);
    assert.match(hub, /istudio\.template_reveal/);
    assert.doesNotMatch(hub, /title="Theme \(Studio 2\.0\)"/);
    assert.match(hub, /theme\.name/);
    assert.match(hub, /p\.name/);
    assert.match(hub, /localizeCinematicTagline/);
    assert.match(hub, /localizeStudioSceneTitle/);
    assert.match(toolbar, /istudio\.publish_check/);
    assert.doesNotMatch(toolbar, /Publish check/);
    assert.match(scenes, /localizeStudioSceneTitle/);
    assert.match(scenes, /scene\.title/);
    assert.match(checklist, /localizePublishCheckLabel/);
    assert.match(checklist, /item\.detail/);
  });
});
