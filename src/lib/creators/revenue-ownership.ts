/**
 * Template licensing revenue is a distinct book from event packages,
 * ticketing service fees, subscriptions, storage, and admission ticket
 * proceeds. Creators do not earn from those streams unless a separate
 * approved agreement says so.
 *
 * One Celeventic ledger. Itemize checkout; never mix TemplateSale /
 * CREATOR_EARNINGS with EventWallet ticket proceeds.
 */

export const TEMPLATE_LICENSE_REVENUE_STREAM = "TEMPLATE_LICENSE" as const;
export const EVENT_TICKET_REVENUE_STREAM = "EVENT_TICKET" as const;
export const EVENT_PACKAGE_REVENUE_STREAM = "EVENT_PACKAGE" as const;
export const SUBSCRIPTION_REVENUE_STREAM = "SUBSCRIPTION" as const;
export const STORAGE_REVENUE_STREAM = "STORAGE" as const;
export const ADMISSION_TICKET_REVENUE_STREAM = "ADMISSION_TICKET" as const;
export const TICKETING_SERVICE_FEE_REVENUE_STREAM = "TICKETING_SERVICE_FEE" as const;

export const CHECKOUT_REVENUE_STREAMS = [
  TEMPLATE_LICENSE_REVENUE_STREAM,
  EVENT_TICKET_REVENUE_STREAM,
  EVENT_PACKAGE_REVENUE_STREAM,
  SUBSCRIPTION_REVENUE_STREAM,
  STORAGE_REVENUE_STREAM,
  ADMISSION_TICKET_REVENUE_STREAM,
  TICKETING_SERVICE_FEE_REVENUE_STREAM,
] as const;

export type CheckoutRevenueStream = (typeof CHECKOUT_REVENUE_STREAMS)[number];

export const CREATOR_EARNINGS_WALLET_KIND = "CREATOR_EARNINGS";
export const EVENT_WALLET_KIND = "EVENT";

export const CREATOR_COMMISSION_WALLET_TYPE = "creator_commission";
export const CREATOR_COMMISSION_REVERSAL_WALLET_TYPE = "creator_commission_reversal";

const CREATOR_ELIGIBLE_STREAMS: readonly CheckoutRevenueStream[] = [TEMPLATE_LICENSE_REVENUE_STREAM];

export interface CheckoutLine {
  stream: CheckoutRevenueStream;
  amountMinor: number;
  currency: string;
  label?: string;
}

export interface ItemizedCheckoutAllocation {
  currency: string;
  lines: Array<CheckoutLine & { amountMinor: number }>;
  templateLicenseMinor: number;
  eventTicketProceedsMinor: number;
  eventPackageMinor: number;
  subscriptionMinor: number;
  storageMinor: number;
  admissionTicketMinor: number;
  ticketingServiceFeeMinor: number;
  creatorEligibleMinor: number;
  platformOtherMinor: number;
  mixedLedgers: false;
}

export function isCheckoutRevenueStream(value: unknown): value is CheckoutRevenueStream {
  return typeof value === "string" && (CHECKOUT_REVENUE_STREAMS as readonly string[]).includes(value);
}

export function creatorEarnsFromStream(stream: CheckoutRevenueStream): boolean {
  return (CREATOR_ELIGIBLE_STREAMS as readonly string[]).includes(stream);
}

export function allocateCheckoutLines(lines: CheckoutLine[]): ItemizedCheckoutAllocation {
  const normalized = lines.map((line) => ({
    ...line,
    amountMinor: Math.max(0, Math.trunc(line.amountMinor)),
    currency: (line.currency || "GHS").toUpperCase(),
  }));
  const currency = normalized[0]?.currency ?? "GHS";
  const sum = (stream: CheckoutRevenueStream) =>
    normalized.filter((row) => row.stream === stream).reduce((acc, row) => acc + row.amountMinor, 0);
  const templateLicenseMinor = sum(TEMPLATE_LICENSE_REVENUE_STREAM);
  const eventTicketProceedsMinor = sum(EVENT_TICKET_REVENUE_STREAM);
  const eventPackageMinor = sum(EVENT_PACKAGE_REVENUE_STREAM);
  const subscriptionMinor = sum(SUBSCRIPTION_REVENUE_STREAM);
  const storageMinor = sum(STORAGE_REVENUE_STREAM);
  const admissionTicketMinor = sum(ADMISSION_TICKET_REVENUE_STREAM);
  const ticketingServiceFeeMinor = sum(TICKETING_SERVICE_FEE_REVENUE_STREAM);
  const creatorEligibleMinor = normalized
    .filter((row) => creatorEarnsFromStream(row.stream))
    .reduce((acc, row) => acc + row.amountMinor, 0);
  const platformOtherMinor =
    eventTicketProceedsMinor +
    eventPackageMinor +
    subscriptionMinor +
    storageMinor +
    admissionTicketMinor +
    ticketingServiceFeeMinor;
  return {
    currency,
    lines: normalized,
    templateLicenseMinor,
    eventTicketProceedsMinor,
    eventPackageMinor,
    subscriptionMinor,
    storageMinor,
    admissionTicketMinor,
    ticketingServiceFeeMinor,
    creatorEligibleMinor,
    platformOtherMinor,
    mixedLedgers: false,
  };
}

export function assertTemplateRevenueNotMixedWithTickets(allocation: ItemizedCheckoutAllocation): void {
  if (allocation.mixedLedgers) {
    throw new Error("Template licensing must not share a ledger with ticket proceeds.");
  }
  if (allocation.creatorEligibleMinor !== allocation.templateLicenseMinor) {
    throw new Error("Creators only earn from template licensing unless a separate agreement exists.");
  }
}

export function templateLicenseCheckoutMetadata(input: {
  templateId: string;
  sellingPriceMinor: number;
  currency: string;
  licenseType: string;
}): Record<string, unknown> {
  return {
    kind: "template-license",
    revenueStream: TEMPLATE_LICENSE_REVENUE_STREAM,
    walletKind: CREATOR_EARNINGS_WALLET_KIND,
    templateId: input.templateId,
    sellingPriceMinor: input.sellingPriceMinor,
    currency: input.currency,
    licenseType: input.licenseType,
  };
}
