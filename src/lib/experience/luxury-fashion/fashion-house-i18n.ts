import type { FashionNavLabel, LuxuryFashionHouseConfig } from "./types";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const NAV_KEYS: Record<string, string> = {
  experience: "invite.fashion_nav_experience",
  "store-preview": "invite.fashion_nav_store",
  collection: "invite.fashion_nav_collection",
  rsvp: "invite.fashion_nav_rsvp",
  location: "invite.fashion_nav_location",
  social: "invite.fashion_nav_social",
};

const DEFAULT_COPY: Record<string, string> = {
  "Enter Experience": "invite.fashion_nav_experience",
  "Store Preview": "invite.fashion_nav_store",
  "View Collection": "invite.fashion_nav_collection",
  RSVP: "invite.fashion_nav_rsvp",
  Location: "invite.fashion_nav_location",
  "Stay Connected": "invite.fashion_nav_social",
  "Follow Femmora": "invite.fashion_follow_femmora",
  "TAP TO OPEN": "invite.fashion_tap_to_open",
  "Enter the Atelier": "invite.fashion_enter_atelier",
  "A quiet house. A first light.": "invite.fashion_teaser_line",
  "A private first look": "invite.fashion_whisper_line",
  "An invitation to experience the house.": "invite.fashion_hub_lede",
  "Swipe to explore": "invite.fashion_swipe_hint",
  "Step inside": "invite.fashion_step_inside",
  "The house is waiting": "invite.fashion_house_waiting",
  "STEP INSIDE FEMMORA": "invite.fashion_step_inside_femmora",
  "PRIVATE INVITATION": "invite.fashion_private_invitation",
  OPEN: "invite.fashion_open",
  "View on Google Maps": "invite.fashion_maps_cta",
  "Copy location": "invite.fashion_copy_location",
  "Share location": "invite.fashion_share_location",
  "The house is now open": "invite.fashion_house_open",
  "Femmora is now open": "invite.fashion_femmora_open",
  "Replay the unveiling": "invite.fashion_replay",
  "The first look": "invite.fashion_first_look",
  "Experience the house": "invite.fashion_experience_house",
  "Experience Femmora": "invite.fashion_experience_femmora",
  "Continue to the invitation": "invite.fashion_continue",
  "Compliments and guest wishes to the host": "invite.fashion_wishes_title",
  "Compliments and guest wishes to the host of Femmora": "invite.fashion_wishes_title_femmora",
  "The atelier is still quiet. Leave the first compliment.": "invite.fashion_wishes_empty",
  "Thank You for your feedback.": "invite.fashion_wishes_thanks",
  "Will we see you?": "invite.fashion_rsvp_heading",
  "Will we see you at Femmora?": "invite.fashion_rsvp_heading_femmora",
  "Will we see you at Maison Vale?": "invite.fashion_rsvp_heading_vale",
  "Yes. I'll be there": "invite.fashion_rsvp_accept",
  "Yes, maybe, or unable to attend, we will keep your place with care.": "invite.fashion_rsvp_lede",
  "Yes, maybe, or unable to attend, we can deliver wherever you are.": "invite.fashion_rsvp_lede_femmora",
  "A new chapter in style.": "invite.fashion_finale_kicker",
  "We'll see you inside.": "invite.fashion_finale_message",
  "Exclusive invitation": "invite.fashion_exclusive",
  "We can't wait to welcome you": "invite.fashion_welcome_wait",
  "The Collection": "invite.fashion_collection_title",
  "First looks": "invite.fashion_first_looks",
  "Online vision store": "invite.fashion_vision_kicker",
  "The house, in your hands": "invite.fashion_vision_title",
  "A first look at shopping the collection from anywhere.": "invite.fashion_vision_line",
  "Buy online": "invite.fashion_buy_online",
  "Our Bespoke digital store is on its way, shop the collection from anywhere.": "invite.fashion_vision_line_femmora",
  "Nationwide delivery": "invite.fashion_nationwide",
  "Opening soon": "invite.fashion_opening_soon",
  Opening: "invite.fashion_opening",
  "Follow on Instagram": "invite.fashion_follow_instagram",
  "The doors open in": "invite.fashion_doors_open_in",
  "The doors are open": "invite.fashion_doors_open",
  "Shop is open": "invite.fashion_shop_open",
  "Walk-in now. We are ready to serve you.": "invite.fashion_walk_in",
  Both: "invite.fashion_visit_both",
  "29 August": "invite.fashion_visit_29_august",
  "30 August": "invite.fashion_visit_30_august",
  "12 September": "invite.fashion_visit_12_september",
  "13 September": "invite.fashion_visit_13_september",
  "Discover new arrivals, behind-the-scenes moments, and more from the world of Femmora.":
    "invite.fashion_social_intro_femmora",
  "Watch the launch": "invite.fashion_watch_launch",
};

function localizeDefault(value: string | undefined, t: Translate): string | undefined {
  if (value == null) return value;
  const key = DEFAULT_COPY[value];
  return key ? t(key) : value;
}

function localizeNav(labels: FashionNavLabel[], t: Translate): FashionNavLabel[] {
  return labels.map((item) => {
    const byDefault = DEFAULT_COPY[item.label];
    if (byDefault) return { ...item, label: t(byDefault) };
    const byId = NAV_KEYS[item.id];
    if (byId && item.label.trim() === "") return { ...item, label: t(byId) };
    return item;
  });
}

export function localizeFashionLookCaption(caption: string | undefined, t: Translate): string {
  const value = caption?.trim();
  if (!value) return t("invite.fashion_look");
  const numbered = value.match(/^Look (\d+)$/);
  if (numbered) return t("invite.fashion_look_n", { n: numbered[1] });
  return value;
}

export function localizeFashionSocialTitle(title: string, houseName: string, t: Translate): string {
  const value = title.trim();
  if (!value || value === "Stay Connected") return t("invite.fashion_nav_social");
  if (value === "Follow Femmora") return t("invite.fashion_follow_femmora");
  if (houseName.trim() && value === `Follow ${houseName.trim()}`) {
    return t("invite.fashion_follow_house", { house: houseName.trim() });
  }
  return value;
}

export function localizeFashionSocialCta(cta: string, t: Translate): string {
  const value = cta.trim();
  if (value === "Follow on Instagram") return t("invite.fashion_follow_instagram");
  const follow = value.match(/^Follow on (.+)$/);
  if (follow) return t("invite.fashion_follow_platform", { platform: follow[1] });
  if (value === "Message on WhatsApp") return t("invite.fashion_whatsapp_message");
  return value;
}

export function localizeFashionFollowAria(
  houseName: string | undefined,
  platformLabel: string,
  t: Translate
): string {
  return t("invite.fashion_follow_aria", {
    house: houseName?.trim() || t("invite.fashion_the_house"),
    platform: platformLabel,
  });
}

export function fashionHouseI18nKeys(): string[] {
  return [...new Set(Object.values(DEFAULT_COPY))];
}

export function localizeFashionHouse(
  house: LuxuryFashionHouseConfig,
  t: Translate
): LuxuryFashionHouseConfig {
  return {
    ...house,
    navLabels: localizeNav(house.navLabels, t),
    unveilingLabel: localizeDefault(house.unveilingLabel, t) ?? house.unveilingLabel,
    teaserLine: localizeDefault(house.teaserLine, t) ?? house.teaserLine,
    whisperLine: localizeDefault(house.whisperLine, t) ?? house.whisperLine,
    hubLede: localizeDefault(house.hubLede, t) ?? house.hubLede,
    swipeHint: localizeDefault(house.swipeHint, t) ?? house.swipeHint,
    portalWelcome: localizeDefault(house.portalWelcome, t) ?? house.portalWelcome,
    portalPrompt: localizeDefault(house.portalPrompt, t) ?? house.portalPrompt,
    envelopeFaceLine: localizeDefault(house.envelopeFaceLine, t) ?? house.envelopeFaceLine,
    folioFaceLine: localizeDefault(house.folioFaceLine, t) ?? house.folioFaceLine,
    cardCtaLabel: localizeDefault(house.cardCtaLabel, t) ?? house.cardCtaLabel,
    mapsCtaLabel: localizeDefault(house.mapsCtaLabel, t) ?? house.mapsCtaLabel,
    copyLocationLabel: localizeDefault(house.copyLocationLabel, t) ?? house.copyLocationLabel,
    shareLocationLabel: localizeDefault(house.shareLocationLabel, t) ?? house.shareLocationLabel,
    countdownEndedLabel: localizeDefault(house.countdownEndedLabel, t) ?? house.countdownEndedLabel,
    replayUnveilingLabel: localizeDefault(house.replayUnveilingLabel, t) ?? house.replayUnveilingLabel,
    filmChapterTitle: localizeDefault(house.filmChapterTitle, t) ?? house.filmChapterTitle,
    filmChapterLede: localizeDefault(house.filmChapterLede, t) ?? house.filmChapterLede,
    filmCta: localizeDefault(house.filmCta, t) ?? house.filmCta,
    filmSkipLabel: localizeDefault(house.filmSkipLabel, t) ?? house.filmSkipLabel,
    wishesTitle: localizeDefault(house.wishesTitle, t) ?? house.wishesTitle,
    wishesEmpty: localizeDefault(house.wishesEmpty, t) ?? house.wishesEmpty,
    rsvpHeading: localizeDefault(house.rsvpHeading, t) ?? house.rsvpHeading,
    rsvpAcceptedLabel: localizeDefault(house.rsvpAcceptedLabel, t) ?? house.rsvpAcceptedLabel,
    rsvpLede: localizeDefault(house.rsvpLede, t) ?? house.rsvpLede,
    finaleKicker: localizeDefault(house.finaleKicker, t) ?? house.finaleKicker,
    finaleMessage: localizeDefault(house.finaleMessage, t) ?? house.finaleMessage,
    lookbookTitle: localizeDefault(house.lookbookTitle, t) ?? house.lookbookTitle,
    lookbookKicker: localizeDefault(house.lookbookKicker, t) ?? house.lookbookKicker,
    visionStoreKicker: localizeDefault(house.visionStoreKicker, t) ?? house.visionStoreKicker,
    visionStoreTitle: localizeDefault(house.visionStoreTitle, t) ?? house.visionStoreTitle,
    visionStoreLine: localizeDefault(house.visionStoreLine, t) ?? house.visionStoreLine,
    visionStoreDeliveryLine: localizeDefault(house.visionStoreDeliveryLine, t) ?? house.visionStoreDeliveryLine,
    visionStoreSoonLabel: localizeDefault(house.visionStoreSoonLabel, t) ?? house.visionStoreSoonLabel,
    socialTitle: localizeDefault(house.socialTitle, t) ?? house.socialTitle,
    socialCtaLabel: localizeDefault(house.socialCtaLabel, t) ?? house.socialCtaLabel,
    socialIntroText: localizeDefault(house.socialIntroText, t) ?? house.socialIntroText,
    countdownBeforeLabel: localizeDefault(house.countdownBeforeLabel, t) ?? house.countdownBeforeLabel,
    countdownAfterLabel: localizeDefault(house.countdownAfterLabel, t) ?? house.countdownAfterLabel,
    countdownAfterKicker: localizeDefault(house.countdownAfterKicker, t) ?? house.countdownAfterKicker,
    visitDayOptions: (house.visitDayOptions ?? []).map((day) => ({
      ...day,
      label: localizeDefault(day.label, t) ?? day.label,
    })),
  };
}
