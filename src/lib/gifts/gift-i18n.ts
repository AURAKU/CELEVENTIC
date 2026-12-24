import type { PublicGiftCampaignView } from "@/lib/gifts/gift-privacy";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const GIFT_DEFAULTS: Record<string, string> = {
  "Gift the Couple": "gift.wedding_title",
  "Your presence is the greatest gift, but if you wish to bless us with more": "gift.wedding_subtitle",
  "Thank you for celebrating with us. If you would like to send a cash gift, you can do so securely and privately below. Your gift goes directly to the couple.":
    "gift.wedding_description",
  "How much would you like to gift?": "gift.amount_prompt",
  "Leave a note for the couple (optional)": "gift.message_couple",
  "With love and gratitude": "gift.wedding_thanks_title",
  "Your gift has been received with so much love. On behalf of the couple. Thank you for being part of our forever.":
    "gift.wedding_thanks_message",
  "Your gift is private. Only the couple can see it.": "gift.privacy_couple",
  "Send a Cash Gift": "gift.cash_title",
  "A simple, secure way to bless the celebrants": "gift.cash_subtitle",
  "If you would like to send a cash gift, you can do so securely below. Your gift goes directly to the host.":
    "gift.cash_description",
  "Leave a note for the host (optional)": "gift.message_host",
  "Thank You": "gift.thank_you",
  "Your gift has been received. Thank you for celebrating with us.": "gift.cash_thanks_message",
  "Your gift is private. Only the host can see it.": "gift.privacy_host",
  "Send a Gift": "invite.send_gift",
  "Help us shower her with love": "gift.bridal_subtitle",
  "If you would like to send a cash gift instead of a wrapped one, you can do so securely below.":
    "gift.bridal_description",
  "Leave a note for the bride (optional)": "gift.message_bride",
  "Your gift has been received with gratitude. Thank you for the love.": "gift.bridal_thanks_message",
  "Bless the Baby": "gift.baby_title",
  "A little something for the newest arrival": "gift.baby_subtitle",
  "If you would like to send a cash gift for the baby, you can do so securely below.": "gift.baby_description",
  "Leave a note for the family (optional)": "gift.message_family",
  "Your gift has been received. Thank you for welcoming our little one.": "gift.baby_thanks_message",
  "Your gift is private. Only the family can see it.": "gift.privacy_family",
  "Send a Birthday Gift": "gift.birthday_title",
  "Make the day even sweeter": "gift.birthday_subtitle",
  "If you would like to send a cash gift, you can do so securely below.": "gift.generic_description",
  "Leave a birthday note (optional)": "gift.message_birthday",
  "Your gift has been received. Thank you for making the day special.": "gift.birthday_thanks_message",
  "Your gift is private. Only the celebrant can see it.": "gift.privacy_celebrant",
  "Celebrating another year of love": "gift.anniversary_subtitle",
  "Your gift has been received with love. Thank you for celebrating with us.": "gift.anniversary_thanks_message",
  "Celebrate the achievement": "gift.graduation_subtitle",
  "Leave a congratulations note (optional)": "gift.message_congrats",
  "Your gift has been received. Thank you for celebrating this milestone.": "gift.graduation_thanks_message",
  "Your gift is private. Only the graduate can see it.": "gift.privacy_graduate",
  "Send a Housewarming Gift": "gift.housewarming_title",
  "Help make the new house a home": "gift.housewarming_subtitle",
  "Your gift has been received. Thank you for warming our new home.": "gift.housewarming_thanks_message",
  "Bless the Child": "gift.naming_title",
  "A gift for the naming ceremony": "gift.naming_subtitle",
  "Leave a blessing for the child (optional)": "gift.message_blessing",
  "Your gift has been received. Thank you for blessing our child.": "gift.naming_thanks_message",
  "Join us in giving thanks": "gift.thanksgiving_subtitle",
  "Leave a note (optional)": "gift.message_note",
  "Your gift has been received with gratitude.": "gift.thanksgiving_thanks_message",
  "Send Your Support": "gift.funeral_title",
  "Stand with the family in this season": "gift.funeral_subtitle",
  "If you would like to send financial support to the bereaved family, you can do so securely below.":
    "gift.funeral_description",
  "Send Support": "gift.funeral_cta",
  "How much would you like to send?": "gift.amount_prompt_send",
  "Leave a message of condolence (optional)": "gift.message_condolence",
  "Your support has been received. The family is deeply grateful for your kindness.": "gift.funeral_thanks_message",
  "Your support is private. Only the family can see it.": "gift.privacy_support",
  "A secure way to bless the host": "gift.general_subtitle",
  "Your gift has been received. Thank you.": "gift.general_thanks_message",
  "A gesture of support": "gift.companion_support",
  "A gift, from the heart": "gift.companion_heart",
  "Your presence at this celebration means the most. Should you wish to send a gift to the celebrants, you may do so securely here.":
    "gift.teaser_couple",
  "Your presence means so much. Should you wish to send support to the family, you may do so securely here.":
    "gift.teaser_funeral",
  "Your presence means the most. Should you wish to send a gift to the family, you may do so securely here.":
    "gift.teaser_family",
  "Your presence at this celebration means the most. Should you wish to send a gift to the hosts, you may do so securely here.":
    "gift.teaser_host",
  "Entirely optional · Securely processed": "gift.companion_optional",
  "Wedding gift": "gift.type_wedding",
  "Cash gift": "gift.type_cash",
  "Bridal shower gift": "gift.type_bridal",
  "Baby gift": "gift.type_baby",
  "Birthday gift": "gift.type_birthday",
  "Anniversary gift": "gift.type_anniversary",
  "Graduation gift": "gift.type_graduation",
  "Housewarming gift": "gift.type_housewarming",
  "Naming ceremony gift": "gift.type_naming",
  "Thanksgiving gift": "gift.type_thanksgiving",
  "Funeral support": "gift.type_funeral",
  Gift: "gift.type_gift",
  "Your gift is private.": "invite.gift_private",
  "Gifting has closed.": "gift.closed",
};

const GIFT_RUNTIME: Record<string, string> = {
  "We could not open Paystack for this invitation.": "gift.paystack_invite_failed",
  "Gift wallet is not available.": "gift.wallet_unavailable",
  "Please tell the couple who the gift is from.": "gift.need_name",
  "Please add a mobile money number for your receipt.": "gift.need_phone",
  "We could not start this gift. Please try again.": "gift.start_failed",
  "Live checkout is not available on this host. Use the public Celeventic site.": "gift.live_checkout_unavailable",
  "Paystack is not connected for this invitation. Please try again shortly.": "gift.paystack_not_connected",
  "Gifting is temporarily unavailable. Please try again shortly.": "gift.temporarily_unavailable",
  "We could not open Paystack checkout. Please try again.": "gift.paystack_open_failed",
  "Paystack took too long to respond. Please try again.": "gift.paystack_timeout",
  "Network problem. Please check your connection and try again.": "gift.network",
  "We could not find this gift. You can try sending it again.": "gift.not_found",
  "Gifting has closed.": "gift.closed",
  "Send a Cash Gift": "gift.cash_title",
  "Send a cash gift": "gift.cash_title_lower",
  "Choose an amount": "gift.choose_amount",
  "A note for the couple": "gift.note_couple",
};

const CAMPAIGN_FIELDS = [
  "title",
  "subtitle",
  "description",
  "ctaLabel",
  "amountPrompt",
  "messagePrompt",
  "privacyNote",
  "closedReason",
] as const;

export function giftMoneyLocale(locale: string): string {
  if (locale === "zh") return "zh-CN";
  if (locale === "fr") return "fr-FR";
  return "en-GH";
}

export function localizeGiftDefault(value: string | null | undefined, t: Translate): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return value ?? undefined;
  const key = GIFT_DEFAULTS[trimmed];
  return key ? t(key) : trimmed;
}

export function localizeGiftRuntimeMessage(message: string | null | undefined, t: Translate): string {
  const trimmed = message?.trim() ?? "";
  if (!trimmed) return trimmed;
  const key = GIFT_RUNTIME[trimmed] ?? GIFT_DEFAULTS[trimmed];
  return key ? t(key) : trimmed;
}

export function localizeGiftCampaign(
  campaign: PublicGiftCampaignView,
  t: Translate
): PublicGiftCampaignView {
  const next = { ...campaign };
  for (const field of CAMPAIGN_FIELDS) {
    const value = next[field];
    if (typeof value === "string") {
      next[field] = localizeGiftDefault(value, t) ?? value;
    }
  }
  return next;
}

export function localizeGiftMethodLabel(
  id: string,
  label: string,
  t: Translate,
  short = false
): string {
  if (id === "CARD") return t(short ? "gift.card_short" : "gift.card");
  if (id === "BANK_TRANSFER") return t(short ? "gift.bank_short" : "gift.bank");
  return label;
}

export function giftI18nKeys(): string[] {
  return [
    ...new Set([
      ...Object.values(GIFT_DEFAULTS),
      ...Object.values(GIFT_RUNTIME),
      "gift.cash_title_lower",
      "gift.your_name",
      "gift.name_placeholder",
      "gift.mobile_number",
      "gift.optional_blessing",
      "gift.pay_with",
      "gift.hide_form",
      "gift.scan_send",
      "gift.connecting",
      "gift.enter_amount",
      "gift.or_own_amount",
      "gift.min_gift",
      "gift.max_gift",
      "gift.opening_paystack",
      "gift.paystack_secure",
      "gift.just_a_moment",
      "gift.confirming",
      "gift.confirming_body",
      "gift.checking",
      "gift.check_again",
      "gift.back_to_form",
      "gift.card_preview",
      "gift.with_gratitude",
      "gift.couple_receive",
      "gift.receipt_keep",
      "gift.your_note",
      "gift.from",
      "gift.anonymous",
      "gift.a_guest",
      "gift.celebration",
      "gift.gift_label",
      "gift.paid_with",
      "gift.date",
      "gift.reference",
      "gift.blessing",
      "gift.save_card",
      "gift.send_again",
      "gift.open_receipt",
      "gift.card_private",
      "gift.still_with_you",
      "gift.did_not_go",
      "gift.mismatch",
      "gift.nothing_taken_couple",
      "gift.nothing_taken",
      "gift.try_again",
      "gift.mobile_money",
      "gift.card",
      "gift.card_short",
      "gift.bank",
      "gift.bank_short",
      "gift.formerly",
      "gift.closed_title",
      "gift.closed_thanks",
      "gift.who_from",
      "gift.share_name",
      "gift.name_optional",
      "gift.phone_hint",
      "gift.anonymous_send",
      "gift.need_receipt_phone",
      "gift.need_from",
      "gift.how_pay",
      "gift.confirm_gift",
      "gift.gift_amount",
      "gift.via",
      "gift.none",
      "gift.preparing",
      "gift.authorize_note",
      "gift.opening_secure",
      "gift.dont_close",
      "gift.go_back",
      "gift.step_n",
      "gift.or_own",
    ]),
  ];
}
