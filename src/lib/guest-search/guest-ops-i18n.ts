type Translate = (key: string, params?: Record<string, string | number>) => string;

const AUDIT_FILTER_KEYS: Record<string, string> = {
  all_incomplete: "dashboard.audit_incomplete",
  party_mix: "dashboard.audit_party_mix",
  missing_qr: "dashboard.audit_missing_qr",
  missing_code: "dashboard.audit_missing_code",
  missing_link: "dashboard.audit_missing_link",
  missing_both_qr_code: "dashboard.audit_missing_both",
  invalid_code: "dashboard.audit_invalid_code",
  duplicate_code: "dashboard.audit_duplicate_code",
  revoked: "dashboard.audit_revoked_qr",
  complete: "dashboard.audit_complete",
  needs_review: "dashboard.audit_needs_review",
};

const AUDIT_BADGE_KEYS: Record<string, string> = {
  "Missing QR": "dashboard.audit_missing_qr",
  "Missing Code": "dashboard.audit_missing_code",
  "Missing Link": "dashboard.audit_missing_link",
  "Invalid Code": "dashboard.audit_invalid_code",
  "Possible Duplicate": "dashboard.audit_possible_dup",
  "Needs Review": "dashboard.audit_needs_review",
  Complete: "dashboard.audit_complete",
};

const IMPORT_STATUS_KEYS: Record<string, string> = {
  READY: "dashboard.imp_ready",
  NEEDS_REVIEW: "dashboard.imp_needs_review",
  DUPLICATE: "dashboard.imp_possible_dup",
  INVALID: "dashboard.imp_cannot",
  SKIPPED: "dashboard.imp_skipped",
  GENERATING: "dashboard.imp_creating",
  GENERATED: "dashboard.imp_created",
  FAILED: "dashboard.imp_failed",
  DRAFT: "dashboard.imp_status_draft",
  COMPLETED: "dashboard.imp_status_completed",
  PARTIAL: "dashboard.imp_status_partial",
  ROLLED_BACK: "dashboard.imp_status_rolled",
  CANCELLED: "dashboard.imp_status_cancelled",
};

const IMPORT_FIELD_KEYS: Record<string, string> = {
  name: "dashboard.imp_field_name",
  email: "dashboard.imp_field_email",
  phone: "dashboard.imp_field_phone",
  partySize: "dashboard.imp_field_party",
  partyType: "dashboard.imp_field_type",
  memberNames: "dashboard.imp_field_members",
  tags: "dashboard.imp_field_tags",
  groupName: "dashboard.imp_field_group",
  tableNumber: "dashboard.imp_field_table",
  seatLabel: "dashboard.imp_field_seat",
  notes: "dashboard.imp_field_notes",
  ignore: "dashboard.imp_field_ignore",
};

const TEMPLATE_HELP_KEYS: Record<string, { header: string; help: string }> = {
  "Guest name": { header: "dashboard.imp_col_name", help: "dashboard.imp_col_name_help" },
  "Email / Phone": { header: "dashboard.imp_col_contact", help: "dashboard.imp_col_contact_help" },
  "People admitted": { header: "dashboard.imp_col_party", help: "dashboard.imp_col_party_help" },
  "Invitation type": { header: "dashboard.imp_col_type", help: "dashboard.imp_col_type_help" },
  "Party member names": { header: "dashboard.imp_col_members", help: "dashboard.imp_col_members_help" },
  Tags: { header: "dashboard.imp_col_tags", help: "dashboard.imp_col_tags_help" },
  Group: { header: "dashboard.imp_col_group", help: "dashboard.imp_col_group_help" },
  "Table / Seat": { header: "dashboard.imp_col_seat", help: "dashboard.imp_col_seat_help" },
  Notes: { header: "dashboard.imp_col_notes", help: "dashboard.imp_col_notes_help" },
};

const REQUEST_ERROR_KEYS: Record<string, string> = {
  "Your session expired. Sign in again and retry.": "dashboard.imp_err_session",
  "You do not have permission to manage this event's guest list.": "dashboard.imp_err_forbidden",
  "That import no longer exists. It may have been discarded.": "dashboard.imp_err_missing",
  "That file is too large to upload.": "dashboard.imp_err_large",
  "Too many requests. Wait a moment and try again.": "dashboard.imp_err_rate",
  "The server did not respond. Try again in a moment.": "dashboard.imp_err_timeout",
  "The server is busy. Try again in a moment.": "dashboard.imp_err_busy",
  "That took too long to respond. Try again in a moment.": "dashboard.imp_err_slow",
  "Could not reach the server. Check your connection and try again.": "dashboard.crm_server_retry",
  "Could not reach the server.": "dashboard.crm_server",
};

const VENDOR_STATUS_KEYS: Record<string, string> = {
  ACTIVE: "dashboard.vp_status_active",
  REVOKED: "dashboard.vp_status_revoked",
  EXPIRED: "dashboard.vp_status_expired",
  ARCHIVED: "dashboard.vp_status_archived",
  PAUSED: "dashboard.vp_status_paused",
  FULL: "dashboard.vp_status_full",
};

const VENDOR_MODE_KEYS: Record<string, string> = {
  INDIVIDUAL: "dashboard.vp_mode_ind",
  TEAM: "dashboard.vp_mode_team",
};

const VENDOR_TYPE_KEYS: Record<string, string> = {
  VENDOR: "dashboard.vp_type_vendor",
  PERFORMER: "dashboard.vp_type_performer",
  MUSICAL_BAND: "dashboard.vp_type_band",
  DJ: "dashboard.vp_type_dj",
  MC: "dashboard.vp_type_mc",
  PHOTOGRAPHER: "dashboard.vp_type_photo",
  VIDEOGRAPHER: "dashboard.vp_type_video",
  CATERER: "dashboard.vp_type_caterer",
  DECORATOR: "dashboard.vp_type_decorator",
  VENUE_STAFF: "dashboard.vp_type_venue",
  SECURITY: "dashboard.vp_type_security",
  MEDIA: "dashboard.vp_type_media",
  DRIVER: "dashboard.vp_type_driver",
  TECHNICAL_CREW: "dashboard.vp_type_tech",
  PRODUCTION: "dashboard.vp_type_production",
  VOLUNTEER: "dashboard.vp_type_volunteer",
  SPONSOR: "dashboard.vp_type_sponsor",
  EXHIBITOR: "dashboard.vp_type_exhibitor",
  CUSTOM: "dashboard.vp_type_custom",
};

const VENDOR_ACCESS_KEYS: Record<string, { label: string; hint: string }> = {
  UNLIMITED: { label: "dashboard.vp_access_unlimited", hint: "dashboard.vp_access_unlimited_hint" },
  CUSTOM: { label: "dashboard.vp_access_limited", hint: "dashboard.vp_access_limited_hint" },
  NONE: { label: "dashboard.vp_access_single", hint: "dashboard.vp_access_single_hint" },
};

const CHANNEL_KEYS: Record<string, string> = {
  qr: "dashboard.vp_channel_qr",
  manual_code: "dashboard.vp_channel_typed",
  dashboard: "dashboard.crm_title",
  offline: "dashboard.vp_channel_offline",
};

export function localizeAuditFilter(key: string, fallback: string, t: Translate): string {
  const mapped = AUDIT_FILTER_KEYS[key];
  return mapped ? t(mapped) : fallback;
}

export function localizeAuditBadge(badge: string, t: Translate): string {
  const mapped = AUDIT_BADGE_KEYS[badge];
  return mapped ? t(mapped) : badge;
}

export function localizeImportStatus(status: string, t: Translate): string {
  const mapped = IMPORT_STATUS_KEYS[status] ?? IMPORT_STATUS_KEYS[status.toUpperCase().replaceAll(" ", "_")];
  return mapped ? t(mapped) : status.replaceAll("_", " ").toLowerCase();
}

export function localizeImportField(value: string, fallback: string, t: Translate): string {
  const mapped = IMPORT_FIELD_KEYS[value];
  return mapped ? t(mapped) : fallback;
}

export function localizeTemplateGuide(
  header: string,
  help: string,
  t: Translate
): { header: string; help: string } {
  const mapped = TEMPLATE_HELP_KEYS[header];
  if (!mapped) return { header, help };
  return { header: t(mapped.header), help: t(mapped.help) };
}

export function localizeImportRequestError(message: string, t: Translate): string {
  const mapped = REQUEST_ERROR_KEYS[message];
  if (mapped) return t(mapped);
  const generic = message.match(/^Something went wrong \((\d+)\)\. Try again\.$/);
  if (generic) return t("dashboard.imp_err_generic", { status: generic[1]! });
  return message;
}

const VENDOR_TYPE_EN: Record<string, string> = {
  VENDOR: "Vendor",
  PERFORMER: "Performer",
  MUSICAL_BAND: "Musical Band",
  DJ: "DJ",
  MC: "MC",
  PHOTOGRAPHER: "Photographer",
  VIDEOGRAPHER: "Videographer",
  CATERER: "Caterer",
  DECORATOR: "Decorator",
  VENUE_STAFF: "Venue Staff",
  SECURITY: "Security Team",
  MEDIA: "Media Team",
  DRIVER: "Driver",
  TECHNICAL_CREW: "Technical Crew",
  PRODUCTION: "Production Team",
  VOLUNTEER: "Volunteer",
  SPONSOR: "Sponsor",
  EXHIBITOR: "Exhibitor",
  CUSTOM: "Other Custom Team",
};

export function localizeVendorTypeLabel(value: string, fallback: string, t: Translate): string {
  const mapped = VENDOR_TYPE_KEYS[value];
  if (!mapped) return fallback;
  const seed = VENDOR_TYPE_EN[value];
  if (seed && fallback !== seed) return fallback;
  return t(mapped);
}

export function localizeVendorAccessOption(
  value: string,
  t: Translate
): { label: string; hint: string } | null {
  const mapped = VENDOR_ACCESS_KEYS[value];
  if (!mapped) return null;
  return { label: t(mapped.label), hint: t(mapped.hint) };
}

export function localizeVendorChannel(channel: string | null | undefined, t: Translate): string {
  if (!channel) return t("dashboard.crm_none");
  const mapped = CHANNEL_KEYS[channel];
  return mapped ? t(mapped) : channel;
}

export function localizeVendorStatus(status: string, t: Translate): string {
  const mapped = VENDOR_STATUS_KEYS[status.toUpperCase()];
  return mapped ? t(mapped) : status;
}

export function localizeVendorMode(mode: string, t: Translate): string {
  const mapped = VENDOR_MODE_KEYS[mode.toUpperCase()];
  return mapped ? t(mapped) : mode;
}

export function localizeVendorAccessLabel(label: string, t: Translate): string {
  if (label === "Unlimited re-entry") return t("dashboard.vp_reentry_unlimited");
  if (label === "Single visit") return t("dashboard.vp_access_single");
  const left = label.match(/^(\d+) of (\d+) re-entries left$/);
  if (left) return t("dashboard.vp_reentry_left", { remaining: left[1]!, limit: left[2]! });
  return label;
}

export function localizeClientCatalogMessage(
  message: string,
  locale: "en" | "fr" | "zh",
  dictionaries: Record<"en" | "fr" | "zh", Record<string, string>>
): string {
  if (locale === "en") return localizeImportRequestError(message, (key) => dictionaries.en[key] ?? message);
  const dict = dictionaries[locale];
  return localizeImportRequestError(message, (key, params) => {
    let value = dict[key] ?? dictionaries.en[key] ?? message;
    if (params) {
      for (const [name, replacement] of Object.entries(params)) {
        value = value.replaceAll(`{${name}}`, String(replacement));
      }
    }
    return value;
  });
}

const AUDIT_REASON_KEYS: Record<string, string> = {
  "Possible duplicate because another invitation on this event uses the same admission number.":
    "dashboard.audit_hint_dup_code",
  "Possible duplicate because both records use the same admission number and event.":
    "dashboard.audit_reason_code",
  "Possible duplicate because both records share the same unique invitation link.":
    "dashboard.audit_reason_link",
  "Possible duplicate because both records use the same email address and event.":
    "dashboard.audit_reason_email",
  "Possible duplicate because both records use the same phone number and event.":
    "dashboard.audit_reason_phone",
  "Possible duplicate because both records use the same normalized full name and event.":
    "dashboard.audit_reason_name",
  "Possible duplicate because similar invitation display names on the same event.":
    "dashboard.audit_reason_similar",
};

const ZONE_KEYS: Record<string, string> = {
  "Main Entrance": "dashboard.vp_zone_main",
  "General Event Area": "dashboard.vp_zone_general",
};

const EVENT_TYPE_KEYS: Record<string, string> = {
  WEDDING: "dashboard.events_type_wedding",
  FUNERAL: "dashboard.events_type_funeral",
  BIRTHDAY: "dashboard.events_type_birthday",
  CONFERENCE: "dashboard.events_type_conference",
  CHURCH_PROGRAM: "dashboard.events_type_church",
  CORPORATE_EVENT: "dashboard.events_type_corporate",
  CONCERT: "dashboard.events_type_concert",
  FESTIVAL: "dashboard.events_type_festival",
  SCHOOL_EVENT: "dashboard.events_type_school",
  PRODUCT_LAUNCH: "dashboard.events_type_launch",
  PRIVATE_EVENT: "dashboard.events_type_private",
  CUSTOM: "dashboard.events_type_custom",
};

const IMPORT_ISSUE_EXACT: Record<string, string> = {
  "A leading spreadsheet formula character was removed from this name.": "dashboard.imp_issue_formula",
  "A guest name is required. Add a name or remove this row.": "dashboard.imp_issue_missing_name",
  "This name is too short to print on an invitation.": "dashboard.imp_issue_short_name",
  "This looks like a column heading rather than a guest.": "dashboard.imp_issue_header",
  "Confirm how many people this family invitation admits.": "dashboard.imp_issue_family",
  "Confirm how many people this group invitation admits.": "dashboard.imp_issue_group",
  "This email address does not look valid. The invitation will not be emailed.": "dashboard.imp_issue_email",
  "This phone number does not look valid. SMS and WhatsApp will be skipped.": "dashboard.imp_issue_phone",
};

export function localizeVendorZone(zone: string, t: Translate): string {
  const mapped = ZONE_KEYS[zone];
  return mapped ? t(mapped) : zone;
}

export function localizeEventTypeLabel(type: string, fallback: string, t: Translate): string {
  const mapped = EVENT_TYPE_KEYS[type];
  return mapped ? t(mapped) : fallback;
}

export function localizeEventStatus(status: string, t: Translate): string {
  if (status === "PUBLISHED") return t("dashboard.events_status_published");
  if (status === "DRAFT") return t("dashboard.events_status_draft");
  if (status === "LIVE") return t("dashboard.evt_status_live");
  return status;
}

const HOST_LABEL_KEYS: Record<string, string> = {
  Couple: "dashboard.create_host_couple",
  Family: "dashboard.create_host_family",
  Celebrant: "dashboard.create_host_celebrant",
  Organizer: "dashboard.create_host_organizer",
  Promoter: "dashboard.create_host_promoter",
  Host: "dashboard.create_host_host",
};

export function localizeCreateHostLabel(label: string, t: Translate): string {
  const mapped = HOST_LABEL_KEYS[label];
  return mapped ? t(mapped) : label;
}

export function localizeAuditHint(hint: string, t: Translate): string {
  const exact = AUDIT_REASON_KEYS[hint];
  if (exact) return t(exact);
  const orphanOne = hint.match(/^Guest “(.+)” has no invitationId; uniquely matches invitation “(.+)”.$/);
  if (orphanOne) return t("dashboard.audit_mix_orphan_one", { guest: orphanOne[1]!, invite: orphanOne[2]! });
  const orphanMany = hint.match(/^Guest “(.+)” has no invitationId \((\d+) possible invitation matches\).$/);
  if (orphanMany) return t("dashboard.audit_mix_orphan_many", { guest: orphanMany[1]!, n: orphanMany[2]! });
  const mixGuest = hint.match(/^Guest “(.+)” is on invitation “(.+)” but matches separate invitation “(.+)”.$/);
  if (mixGuest) {
    return t("dashboard.audit_mix_guest", {
      guest: mixGuest[1]!,
      current: mixGuest[2]!,
      other: mixGuest[3]!,
    });
  }
  const mixPass = hint.match(/^Pass display “(.+)” on “(.+)” matches invitation “(.+)”.$/);
  if (mixPass) {
    return t("dashboard.audit_mix_pass", {
      display: mixPass[1]!,
      current: mixPass[2]!,
      other: mixPass[3]!,
    });
  }
  if (hint.includes("Possible duplicate because") && hint.includes(". ")) {
    return hint
      .split(/(?<=\.)\s+/)
      .map((part) => localizeAuditHint(part, t))
      .join(" ");
  }
  return hint;
}

export function localizeImportIssueMessage(message: string, t: Translate): string {
  const exact = IMPORT_ISSUE_EXACT[message];
  if (exact) return t(exact);
  const truncated = message.match(/^Name shortened to (\d+) characters\.$/);
  if (truncated) return t("dashboard.imp_issue_truncated", { n: truncated[1]! });
  const invalidSize = message.match(/^"(.+)" is not a whole number, using (\d+) instead\.$/);
  if (invalidSize) return t("dashboard.imp_issue_party_invalid", { value: invalidSize[1]!, n: invalidSize[2]! });
  const capped = message.match(/^Party allowance capped at (\d+)\. Raise the limit in import settings if this is right\.$/);
  if (capped) return t("dashboard.imp_issue_party_capped", { n: capped[1]! });
  const detected = message.match(/^Detected as (.+) admitting (\d+)\.$/);
  if (detected) return t("dashboard.imp_issue_detected", { type: detected[1]!, n: detected[2]! });
  const phone = message.match(/^Normalised to (.+)\.$/);
  if (phone) return t("dashboard.imp_issue_phone_norm", { phone: phone[1]! });
  const dupContact = message.match(/^Same contact details as row (\d+) in this import\.$/);
  if (dupContact) return t("dashboard.imp_issue_dup_contact", { n: dupContact[1]! });
  const dupName = message.match(/^Same name as row (\d+) in this import\.$/);
  if (dupName) return t("dashboard.imp_issue_dup_name", { n: dupName[1]! });
  const dupGuest = message.match(/^"(.+)" is already on this event's guest list\.$/);
  if (dupGuest) return t("dashboard.imp_issue_dup_guest", { name: dupGuest[1]! });
  const dupInvite = message.match(/^An invitation named "(.+)" already exists for this event\.$/);
  if (dupInvite) return t("dashboard.imp_issue_dup_invite", { name: dupInvite[1]! });
  const seatRow = message.match(/^(.+) seat (.+) is also claimed by row (\d+)\.$/);
  if (seatRow) return t("dashboard.imp_issue_seat_row", { table: seatRow[1]!, seat: seatRow[2]!, n: seatRow[3]! });
  const seatTaken = message.match(/^(.+) seat (.+) is already assigned to another guest\.$/);
  if (seatTaken) return t("dashboard.imp_issue_seat_taken", { table: seatTaken[1]!, seat: seatTaken[2]! });
  return message;
}

export function guestOpsI18nKeys(): string[] {
  return [
    ...Object.values(AUDIT_FILTER_KEYS),
    ...Object.values(AUDIT_BADGE_KEYS),
    ...Object.values(IMPORT_STATUS_KEYS),
    ...Object.values(IMPORT_FIELD_KEYS),
    ...Object.values(TEMPLATE_HELP_KEYS).flatMap((row) => [row.header, row.help]),
    ...Object.values(REQUEST_ERROR_KEYS),
    ...Object.values(VENDOR_TYPE_KEYS),
    ...Object.values(VENDOR_ACCESS_KEYS).flatMap((row) => [row.label, row.hint]),
    ...Object.values(CHANNEL_KEYS),
    ...Object.values(VENDOR_STATUS_KEYS),
    ...Object.values(VENDOR_MODE_KEYS),
    ...Object.values(AUDIT_REASON_KEYS),
    ...Object.values(ZONE_KEYS),
    ...Object.values(EVENT_TYPE_KEYS),
    ...Object.values(HOST_LABEL_KEYS),
    ...Object.values(IMPORT_ISSUE_EXACT),
    "dashboard.imp_err_generic",
    "dashboard.vp_reentry_unlimited",
    "dashboard.vp_reentry_left",
    "dashboard.imp_issue_truncated",
    "dashboard.imp_issue_party_invalid",
    "dashboard.imp_issue_party_capped",
    "dashboard.imp_issue_detected",
    "dashboard.imp_issue_phone_norm",
    "dashboard.imp_issue_dup_contact",
    "dashboard.imp_issue_dup_name",
    "dashboard.imp_issue_dup_guest",
    "dashboard.imp_issue_dup_invite",
    "dashboard.imp_issue_seat_row",
    "dashboard.imp_issue_seat_taken",
    "dashboard.audit_mix_orphan_one",
    "dashboard.audit_mix_orphan_many",
    "dashboard.audit_mix_guest",
    "dashboard.audit_mix_pass",
    "dashboard.evt_status_live",
  ];
}
