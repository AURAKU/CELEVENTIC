type Translate = (key: string, params?: Record<string, string | number>) => string;

const ALLOWANCE_HINTS: Record<string, string> = {
  "A family invitation. Set how many people it should admit.": "dashboard.crm_hint_family",
  "A group invitation. Set how many people it should admit.": "dashboard.crm_hint_group",
  "Reads as a couple, so this admits two.": "dashboard.crm_hint_couple",
};

const PARTY_TYPE_KEYS: Record<string, string> = {
  INDIVIDUAL: "dashboard.crm_type_individual",
  COUPLE: "dashboard.crm_type_couple",
  PLUS_GUEST: "dashboard.crm_type_plus_guest",
  FAMILY: "dashboard.crm_type_family",
  GROUP: "dashboard.crm_type_group",
  individual: "dashboard.crm_type_individual",
  couple: "dashboard.crm_type_couple",
  "plus guest": "dashboard.crm_type_plus_guest",
  family: "dashboard.crm_type_family",
  group: "dashboard.crm_type_group",
};

export function localizeAllowanceHint(hint: string | null | undefined, t: Translate): string | null {
  if (!hint) return null;
  const mapped = ALLOWANCE_HINTS[hint];
  if (mapped) return t(mapped);
  const named = hint.match(/^The name says (\d+) (person|people)\.$/);
  if (named) {
    const n = Number(named[1]);
    return t(n === 1 ? "dashboard.crm_hint_name_one" : "dashboard.crm_hint_name_many", { n });
  }
  return hint;
}

export function localizeDescribeAllowance(partySize: number, t: Translate): string {
  return partySize === 1
    ? t("dashboard.crm_admits_one")
    : t("dashboard.crm_admits_many", { n: partySize });
}

export function localizePartyTypeLabel(partyType: string, t: Translate): string {
  const key = PARTY_TYPE_KEYS[partyType] ?? PARTY_TYPE_KEYS[partyType.replaceAll("_", " ").toLowerCase()];
  return key ? t(key) : partyType.replaceAll("_", " ");
}

export function guestCrmNestedI18nKeys(): string[] {
  return [
    "dashboard.crm_add_guest",
    "dashboard.crm_add_lede",
    "dashboard.crm_name_required",
    "dashboard.crm_name_placeholder",
    "dashboard.crm_phone_optional",
    "dashboard.crm_email_optional",
    "dashboard.crm_phone_saved",
    "dashboard.crm_duplicate_title",
    "dashboard.crm_duplicate_help",
    "dashboard.crm_duplicate_confirm",
    "dashboard.crm_duplicate_block",
    "dashboard.crm_duplicate_maybe",
    "dashboard.crm_create_failed",
    "dashboard.crm_server_retry",
    "dashboard.crm_invited",
    "dashboard.crm_link_copied",
    "dashboard.crm_admits_one",
    "dashboard.crm_admits_many",
    "dashboard.crm_entry_place",
    "dashboard.crm_party_members",
    "dashboard.crm_none",
    "dashboard.crm_hide_preview",
    "dashboard.crm_create_separate",
    "dashboard.crm_add_guest_short",
    "dashboard.crm_creating",
    "dashboard.crm_search_placeholder",
    "dashboard.crm_search_aria",
    "dashboard.crm_search_clear",
    "dashboard.crm_include_archived",
    "dashboard.crm_archived_hidden",
    "dashboard.crm_just_created",
    "dashboard.crm_select_event",
    "dashboard.crm_no_match",
    "dashboard.crm_no_match_hint",
    "dashboard.crm_empty",
    "dashboard.crm_empty_hint",
    "dashboard.crm_matches_one",
    "dashboard.crm_matches_many",
    "dashboard.crm_list_count",
    "dashboard.crm_search_failed",
    "dashboard.crm_hint_family",
    "dashboard.crm_hint_group",
    "dashboard.crm_hint_couple",
    "dashboard.crm_hint_name_one",
    "dashboard.crm_hint_name_many",
    "dashboard.crm_type_individual",
    "dashboard.crm_type_couple",
    "dashboard.crm_type_plus_guest",
    "dashboard.crm_type_family",
    "dashboard.crm_type_group",
    "dashboard.crm_allowance_label",
    "dashboard.crm_fewer",
    "dashboard.crm_more",
    "dashboard.crm_admitted_count",
    "dashboard.crm_seat",
    "dashboard.crm_no_contact",
    "dashboard.crm_private_tag",
    "dashboard.crm_archived",
    "dashboard.crm_pass_revoked",
    "dashboard.crm_admitted",
    "dashboard.crm_reset_invite",
    "dashboard.crm_reset_invite_title",
    "dashboard.crm_reset_named",
    "dashboard.crm_reset_one_failed",
    "dashboard.crm_edit_title",
    "dashboard.crm_restore",
    "dashboard.crm_archive",
    "dashboard.crm_archive_named",
    "dashboard.crm_archive_title",
    "dashboard.crm_delete_named",
    "dashboard.crm_delete_title",
    "dashboard.crm_link",
    "dashboard.crm_copy_failed",
    "dashboard.crm_whatsapp_share",
    "dashboard.crm_more_actions",
    "dashboard.crm_open_invite",
    "dashboard.crm_email_invite",
    "dashboard.crm_download_qr",
    "dashboard.crm_edit_party",
    "dashboard.crm_reset_reentry",
    "dashboard.crm_revoke_pass",
    "dashboard.crm_revoke_named",
    "dashboard.crm_issue_pass",
    "dashboard.crm_restore_invite",
    "dashboard.crm_archive_invite",
    "dashboard.crm_delete_permanent",
    "dashboard.crm_lifecycle_failed",
    "dashboard.crm_no_guest_row",
    "dashboard.crm_save_failed",
    "dashboard.crm_tags_save_failed",
    "dashboard.crm_phone",
    "dashboard.crm_email",
    "dashboard.crm_name",
    "dashboard.crm_tags_later",
    "dashboard.crm_link_stable",
    "dashboard.crm_save_changes",
    "dashboard.crm_saving",
    "dashboard.crm_tags",
    "dashboard.crm_tags_organizer",
    "dashboard.crm_tags_loading",
    "dashboard.crm_tags_empty",
    "dashboard.crm_tag_assign",
    "dashboard.crm_tag_remove",
    "dashboard.crm_tag_delete",
    "dashboard.crm_tag_delete_title",
    "dashboard.crm_tag_delete_confirm",
    "dashboard.crm_tag_placeholder",
    "dashboard.crm_tag_add",
    "dashboard.crm_tags_help",
    "dashboard.crm_tags_load_failed",
    "dashboard.crm_tag_add_failed",
    "dashboard.crm_tag_delete_failed",
    "dashboard.crm_import_title",
    "dashboard.crm_import_lede",
    "dashboard.crm_import_loading",
    "dashboard.crm_import_need_event",
    "dashboard.crm_import_select",
    "dashboard.crm_import_tab",
    "dashboard.crm_import_general",
    "dashboard.crm_import_history",
    "dashboard.crm_invited_named",
  ];
}
