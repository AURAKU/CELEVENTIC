type Translate = (key: string, params?: Record<string, string | number>) => string;

const WISHES_DEFAULTS: Record<string, string> = {
  "Compliments and guest wishes to the host": "invite.fashion_wishes_title",
  "Compliments and guest wishes to the host of Femmora": "invite.fashion_wishes_title_femmora",
  "The atelier is still quiet. Leave the first compliment.": "invite.fashion_wishes_empty",
};

export function localizeGuestWishesDefault(value: string | null | undefined, t: Translate): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const key = WISHES_DEFAULTS[trimmed];
  return key ? t(key) : trimmed;
}

export function guestWishesI18nKeys(): string[] {
  return [
    ...Object.values(WISHES_DEFAULTS),
    "invite.wishes_name",
    "invite.wishes_fashion_name_placeholder",
    "invite.wishes_fashion_message",
    "invite.wishes_fashion_placeholder",
    "invite.wishes_fashion_submit",
    "invite.wishes_fashion_loading",
    "invite.wishes_fashion_success",
    "invite.wishes_fashion_load_more",
    "invite.wishes_unlinked",
    "invite.wishes_save_note_error",
    "invite.wishes_save_error",
    "invite.wishes_update_error",
    "invite.wishes_update_retry",
    "invite.wishes_note_updated",
    "invite.wishes_wish_updated",
    "invite.wishes_delete_error",
    "invite.wishes_delete_retry",
    "invite.wishes_edit_author",
    "invite.wishes_edit_message",
    "invite.wishes_album_hint",
    "invite.wishes_condolence_title",
    "invite.wishes_condolence_lead",
    "invite.wishes_condolence_lead_all",
    "invite.wishes_condolence_message",
    "invite.wishes_condolence_placeholder",
    "invite.wishes_condolence_submit",
    "invite.wishes_condolence_loading",
    "invite.wishes_condolence_empty",
    "invite.wishes_condolence_load_more",
    "invite.wishes_title",
    "invite.wishes_aurelia_lead",
    "invite.wishes_aurelia_lead_all",
    "invite.wishes_aurelia_message",
    "invite.wishes_aurelia_placeholder",
    "invite.wishes_aurelia_submit",
    "invite.wishes_aurelia_loading",
    "invite.wishes_aurelia_empty",
    "invite.wishes_aurelia_success",
    "invite.wishes_aurelia_load_more",
    "invite.wishes_lead",
    "invite.wishes_lead_all",
    "invite.wishes_message",
    "invite.wishes_placeholder",
    "invite.wishes_submit",
    "invite.wishes_loading",
    "invite.wishes_empty",
    "invite.wishes_success",
    "invite.wishes_load_more",
    "invite.wishes_name_placeholder",
    "invite.wishes_edit",
    "invite.wishes_delete",
    "invite.wishes_remove",
    "invite.wishes_remove_title",
    "invite.wishes_this_guest",
    "invite.wishes_confirm_remove_note",
    "invite.wishes_confirm_delete",
    "invite.wishes_aurelia_album_hint",
    "invite.wishes_fashion_album_hint",
  ];
}
