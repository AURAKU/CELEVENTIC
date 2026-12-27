/**
 * Customer-facing template licenses. Commission splits are admin-configurable
 * elsewhere — these labels are not a pricing policy.
 *
 * Customers buy a defined license, not the IP. Creators remain owners of
 * original template designs. Celeventic receives distribution rights for
 * the marketplace.
 *
 * Gross: amount the customer paid for the license.
 * Net: gross minus processor fees and recorded taxes (if those fields exist).
 * Creator commission is a snapshot share of net at purchase time.
 */

export const TEMPLATE_LICENSE_TYPES = [
  "FREE",
  "PER_EVENT",
  "PREMIUM",
  "EXCLUSIVE",
  "COMMERCIAL",
  "SUBSCRIPTION",
] as const;

export type TemplateLicenseType = (typeof TEMPLATE_LICENSE_TYPES)[number];

/** Recurring template subscriptions are not a live billing rail. Do not offer as live. */
export const CREATOR_SELECTABLE_LICENSE_TYPES = [
  "FREE",
  "PER_EVENT",
  "PREMIUM",
  "EXCLUSIVE",
  "COMMERCIAL",
] as const satisfies readonly TemplateLicenseType[];

export type CreatorSelectableLicenseType = (typeof CREATOR_SELECTABLE_LICENSE_TYPES)[number];

export function isTemplateLicenseType(value: unknown): value is TemplateLicenseType {
  return typeof value === "string" && (TEMPLATE_LICENSE_TYPES as readonly string[]).includes(value);
}

export function isCreatorSelectableLicenseType(value: unknown): value is CreatorSelectableLicenseType {
  return typeof value === "string" && (CREATOR_SELECTABLE_LICENSE_TYPES as readonly string[]).includes(value);
}

export function licenseRequiresPayment(licenseType: TemplateLicenseType, priceMinor: number): boolean {
  if (priceMinor > 0) return true;
  if (licenseType === "FREE") return false;
  return false;
}

export function licenseAllowsReuseAcrossEvents(licenseType: TemplateLicenseType): boolean {
  return (
    licenseType === "PREMIUM" ||
    licenseType === "COMMERCIAL" ||
    licenseType === "EXCLUSIVE" ||
    licenseType === "SUBSCRIPTION"
  );
}

export function resolveLicenseType(input: {
  licenseType?: string | null;
  isPremium?: boolean;
  price?: number;
}): TemplateLicenseType {
  const price = Number(input.price ?? 0);
  if (input.isPremium || price > 0) {
    if (isTemplateLicenseType(input.licenseType) && input.licenseType !== "FREE") {
      return input.licenseType;
    }
    return "PREMIUM";
  }
  if (isTemplateLicenseType(input.licenseType)) return input.licenseType;
  return "FREE";
}

export function licenseI18nKey(licenseType: TemplateLicenseType): string {
  switch (licenseType) {
    case "FREE":
      return "creators.license_free";
    case "PREMIUM":
      return "creators.license_premium";
    case "PER_EVENT":
      return "creators.license_per_event";
    case "COMMERCIAL":
      return "creators.license_commercial";
    case "EXCLUSIVE":
      return "creators.license_exclusive";
    case "SUBSCRIPTION":
      return "creators.license_subscription";
  }
}
