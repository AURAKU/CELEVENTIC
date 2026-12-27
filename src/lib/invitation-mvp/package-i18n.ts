type Translate = (key: string, params?: Record<string, string | number>) => string;

const PACKAGE_COPY_KEYS: Record<
  string,
  { name: string; description: string; cta: string; includes?: string }
> = {
  starter: {
    name: "landing.pkg_starter_name",
    description: "landing.pkg_starter_desc",
    cta: "landing.pkg_starter_cta",
  },
  celebration: {
    name: "landing.pkg_classic_name",
    description: "landing.pkg_classic_desc",
    cta: "landing.pkg_classic_cta",
    includes: "landing.pkg_classic_includes",
  },
  signature: {
    name: "landing.pkg_signature_name",
    description: "landing.pkg_signature_desc",
    cta: "landing.pkg_signature_cta",
    includes: "landing.pkg_signature_includes",
  },
  bespoke: {
    name: "landing.pkg_ultimate_name",
    description: "landing.pkg_ultimate_desc",
    cta: "landing.pkg_ultimate_cta",
    includes: "landing.pkg_ultimate_includes",
  },
  customisation: {
    name: "landing.pkg_custom_name",
    description: "landing.pkg_custom_desc",
    cta: "landing.pkg_custom_cta",
    includes: "landing.pkg_custom_includes",
  },
};

const HIGHLIGHT_KEYS: Record<string, string[]> = {
  starter: ["landing.pkg_starter_h1", "landing.pkg_starter_h2", "landing.pkg_starter_h3"],
  celebration: ["landing.pkg_classic_h1", "landing.pkg_classic_h2", "landing.pkg_classic_h3"],
  signature: ["landing.pkg_signature_h1", "landing.pkg_signature_h2", "landing.pkg_signature_h3"],
  bespoke: ["landing.pkg_ultimate_h1", "landing.pkg_ultimate_h2", "landing.pkg_ultimate_h3"],
};

const COMPARE_KEYS: Record<string, string> = {
  "Custom digital invitation": "landing.pkg_compare_invite",
  "RSVP and guest list": "landing.pkg_compare_rsvp",
  "Shareable invitation link": "landing.pkg_compare_link",
  "Premium templates": "landing.pkg_compare_templates",
  "Music, gallery, and QR access": "landing.pkg_compare_media",
  "Interactive experience": "landing.pkg_compare_interactive",
  "Memory Vault and thank-you page": "landing.pkg_compare_memory",
  "Designer-assisted setup": "landing.pkg_compare_designer",
  "Event-day admission team": "landing.pkg_compare_admission",
};

export function localizeInvitationPackageName(slug: string, fallback: string, t: Translate): string {
  const keys = PACKAGE_COPY_KEYS[slug];
  return keys ? t(keys.name) : fallback;
}

export function localizeInvitationPackageDescription(slug: string, fallback: string, t: Translate): string {
  const keys = PACKAGE_COPY_KEYS[slug];
  return keys ? t(keys.description) : fallback;
}

export function localizeInvitationPackageCta(slug: string, fallback: string | undefined, t: Translate): string {
  const keys = PACKAGE_COPY_KEYS[slug];
  if (keys) return t(keys.cta);
  return fallback ?? t("common.choose");
}

export function localizeInvitationPackageIncludes(
  slug: string,
  fallback: string | null | undefined,
  t: Translate
): string | null {
  const keys = PACKAGE_COPY_KEYS[slug];
  if (keys?.includes) return t(keys.includes);
  return fallback ?? null;
}

export function localizeInvitationPackageHighlights(slug: string, fallback: string[], t: Translate): string[] {
  const keys = HIGHLIGHT_KEYS[slug];
  return keys ? keys.map((key) => t(key)) : fallback;
}

export function localizeInvitationCompareLabel(label: string, t: Translate): string {
  const key = COMPARE_KEYS[label];
  return key ? t(key) : label;
}

export function invitationPackageI18nKeys(): string[] {
  return [
    ...Object.values(PACKAGE_COPY_KEYS).flatMap((row) =>
      [row.name, row.description, row.cta, row.includes].filter((value): value is string => Boolean(value))
    ),
    ...Object.values(HIGHLIGHT_KEYS).flat(),
    ...Object.values(COMPARE_KEYS),
    "landing.pkg_quote",
    "landing.pkg_pay_once",
    "landing.pkg_or_email",
    "landing.pkg_guests_n",
    "landing.pkg_revision_one",
    "landing.pkg_revisions_n",
    "landing.pkg_days_n",
    "landing.pkg_compare_caption",
    "landing.pkg_not_included",
    "landing.pkg_additional_charges",
    "landing.pkg_price_from",
  ];
}
