import {
  PLACE_CARD_FALLBACK_RECIPIENT,
  PLACE_CARD_PRESETS,
} from "@/lib/invitation-features/place-card";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const HEADING_KEYS: Record<string, string> = {
  "A place is reserved for you": "invite.place_heading_reserved",
  "Together at our table": "invite.place_heading_couple",
  "Your family is welcome": "invite.place_heading_family",
  "A reserved place for your party": "invite.place_heading_party",
  "Your table awaits": "invite.place_heading_table",
};

const SALUTATION_KEYS: Record<string, string> = {
  Dear: "invite.place_salutation_dear",
  To: "invite.place_salutation_to",
};

const PRESET_KEYS: Record<string, string> = {
  classic: "invite.place_preset_classic",
  couple: "invite.place_preset_couple",
  family: "invite.place_preset_family",
  organisation: "invite.place_preset_organisation",
  reserved_table: "invite.place_preset_table",
};

function localizeIfSeeded(current: string, key: string | undefined, t: Translate): string {
  return key ? t(key) : current;
}

export function localizePlaceCardHeading(heading: string, t: Translate): string {
  return localizeIfSeeded(heading, HEADING_KEYS[heading], t);
}

export function localizePlaceCardSalutation(salutation: string, t: Translate): string {
  return localizeIfSeeded(salutation, SALUTATION_KEYS[salutation], t);
}

export function localizePlaceCardRecipient(line: string, t: Translate): string {
  return line === PLACE_CARD_FALLBACK_RECIPIENT ? t("invite.place_invited_guest") : line;
}

export function localizePlaceCardAllowance(copy: string, t: Translate): string {
  if (!copy) return copy;
  const one = copy.match(/^1 guest only$/i);
  if (one) return t("invite.place_guest_only");
  const many = copy.match(/^(\d+) guests only$/i);
  if (many) return t("invite.place_guests_only", { n: many[1]! });
  return copy;
}

export function localizePlaceCardPresetLabel(presetId: string, t: Translate): string {
  const key = PRESET_KEYS[presetId];
  return key ? t(key) : (PLACE_CARD_PRESETS[presetId]?.label ?? presetId);
}

export function placeCardI18nKeys(): string[] {
  return [
    "invite.place_heading_reserved",
    "invite.place_heading_couple",
    "invite.place_heading_family",
    "invite.place_heading_party",
    "invite.place_heading_table",
    "invite.place_salutation_dear",
    "invite.place_salutation_to",
    "invite.place_invited_guest",
    "invite.place_guest_only",
    "invite.place_guests_only",
    "invite.place_your_card",
    "invite.place_preset_classic",
    "invite.place_preset_couple",
    "invite.place_preset_family",
    "invite.place_preset_organisation",
    "invite.place_preset_table",
    "invite.place_editor_title",
    "invite.place_editor_lede",
    "invite.place_editor_show",
    "invite.place_editor_hide_hint",
    "invite.place_editor_presets",
    "invite.place_editor_heading",
    "invite.place_editor_salutation",
    "invite.place_editor_who",
    "invite.place_editor_guest_name",
    "invite.place_editor_group_name",
    "invite.place_editor_both",
    "invite.place_editor_recipient_type",
    "invite.place_editor_individual",
    "invite.place_editor_plus_one",
    "invite.place_editor_household",
    "invite.place_editor_custom",
    "invite.place_editor_group_hint",
    "invite.place_editor_group_placeholder",
    "invite.place_editor_monogram",
    "invite.place_editor_monogram_hint",
    "invite.place_editor_theme",
    "invite.place_editor_inherit",
    "invite.place_editor_elegant",
    "invite.place_editor_modern",
    "invite.place_editor_festive",
    "invite.place_editor_frame",
    "invite.place_editor_none",
    "invite.place_editor_hairline",
    "invite.place_editor_ornate",
    "invite.place_editor_soft",
    "invite.place_editor_animation",
    "invite.place_editor_fade",
    "invite.place_editor_shimmer",
    "invite.place_editor_visibility",
    "invite.place_editor_when_assigned",
    "invite.place_editor_always",
    "invite.place_editor_allowance",
    "invite.place_editor_allowance_hint",
    "invite.place_editor_wording",
    "invite.place_editor_wording_hint",
    "invite.place_editor_support",
    "invite.place_editor_support_hint",
    "invite.place_editor_order",
    "invite.place_editor_order_hint",
    "invite.place_editor_save",
    "invite.place_editor_loading",
    "invite.place_editor_load_error",
    "invite.place_editor_save_error",
    "invite.place_editor_saved",
    "invite.place_list_button",
    "invite.place_list_guests",
    "invite.place_list_view",
  ];
}
