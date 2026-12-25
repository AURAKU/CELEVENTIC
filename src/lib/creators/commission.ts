/**
 * Creator commission arithmetic.
 *
 * All money is integer minor units (pesewas for GHS). Never use float splits
 * for posting. Default active Admin-configurable policy for qualifying
 * template sales is 15% platform / 85% creator of net. This is a live
 * default, not irreversible law — administrators may change global,
 * category, creator-specific, and promotional rates and effective dates.
 * Rates are snapshotted onto each TemplateSale — historical rows are never rewritten.
 *
 * Paid sales do not wait on a "proposed for founder review" row when this
 * default (or another active agreement) applies.
 *
 * Gross = customer paid amount.
 * Net = gross − disclosed processorFee − recorded tax (floored at 0).
 * Creator share = floor(net * creatorShareBps / 10_000) unless an admin
 * policy exception applies.
 * Platform share = net − creator share.
 */

export const COMMISSION_BPS_DENOMINATOR = 10_000;

/** Default active Admin-configurable policy. Administrators may change this. */
export const DEFAULT_ACTIVE_CREATOR_SHARE_BPS = 8_500;
export const DEFAULT_ACTIVE_PLATFORM_SHARE_BPS = 1_500;
export const DEFAULT_POLICY_IS_IRREVERSIBLE = false;

/** @deprecated Use DEFAULT_ACTIVE_CREATOR_SHARE_BPS. Kept as an alias during the 15/85 cutover. */
export const PROPOSED_DEFAULT_CREATOR_SHARE_BPS = DEFAULT_ACTIVE_CREATOR_SHARE_BPS;
/** @deprecated Use DEFAULT_ACTIVE_PLATFORM_SHARE_BPS. */
export const PROPOSED_DEFAULT_PLATFORM_SHARE_BPS = DEFAULT_ACTIVE_PLATFORM_SHARE_BPS;

export const CREATOR_TERMS_VERSION = "creators-terms-2026-12-24";

export const DEFAULT_TEMPLATE_AGREEMENT_ID = "agr_default_creator_template_15_85";

export interface CommissionAgreementSnapshot {
  id: string;
  creatorShareBps: number;
  platformShareBps: number;
  holdDays: number;
  /** When false, the row does not apply. The live default 15/85 agreement is active. */
  isActive: boolean;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  templateId: string | null;
  productType: string | null;
  /** Independent seller-economy category (CREATOR_TEMPLATE, VENDOR_SERVICE, …). */
  businessCategory?: string | null;
  /** Creator-specific exception. Persisted in agreement notes until a dedicated column ships. */
  creatorUserId?: string | null;
  promotional?: boolean;
  minPriceMinor?: number | null;
  maxPriceMinor?: number | null;
  /**
   * Proposed-only rows never apply. The live default 15/85 agreement is active
   * and does not require a separate founder-review activation.
   */
  proposedForFounderReview: boolean;
}

export interface CommissionSplitInput {
  grossMinor: number;
  processorFeeMinor?: number;
  taxMinor?: number;
  creatorShareBps: number;
}

export interface CommissionSplit {
  grossMinor: number;
  processorFeeMinor: number;
  taxMinor: number;
  netMinor: number;
  creatorShareBps: number;
  platformShareBps: number;
  creatorMinor: number;
  platformMinor: number;
}

export function assertValidShareBps(creatorShareBps: number, platformShareBps?: number): void {
  if (!Number.isInteger(creatorShareBps) || creatorShareBps < 0 || creatorShareBps > COMMISSION_BPS_DENOMINATOR) {
    throw new Error("Creator share must be an integer between 0 and 10000 basis points.");
  }
  if (platformShareBps !== undefined) {
    if (!Number.isInteger(platformShareBps) || platformShareBps < 0) {
      throw new Error("Platform share must be a non-negative integer in basis points.");
    }
    if (creatorShareBps + platformShareBps !== COMMISSION_BPS_DENOMINATOR) {
      throw new Error("Creator and platform shares must sum to 10000 basis points.");
    }
  }
}

export function splitCreatorCommission(input: CommissionSplitInput): CommissionSplit {
  const grossMinor = Math.max(0, Math.trunc(input.grossMinor));
  const processorFeeMinor = Math.max(0, Math.trunc(input.processorFeeMinor ?? 0));
  const taxMinor = Math.max(0, Math.trunc(input.taxMinor ?? 0));
  assertValidShareBps(input.creatorShareBps);
  const deducted = processorFeeMinor + taxMinor;
  const netMinor = Math.max(0, grossMinor - deducted);
  const creatorMinor = Math.floor((netMinor * input.creatorShareBps) / COMMISSION_BPS_DENOMINATOR);
  const platformMinor = netMinor - creatorMinor;
  return {
    grossMinor,
    processorFeeMinor,
    taxMinor,
    netMinor,
    creatorShareBps: input.creatorShareBps,
    platformShareBps: COMMISSION_BPS_DENOMINATOR - input.creatorShareBps,
    creatorMinor,
    platformMinor,
  };
}

export function saleIdempotencyKey(input: {
  paymentId?: string | null;
  buyerUserId: string;
  templateId: string;
  licenseType: string;
}): string {
  if (input.paymentId) return `template-sale:payment:${input.paymentId}`;
  return `template-sale:free:${input.buyerUserId}:${input.templateId}:${input.licenseType}`;
}

export function agreementAppliesAt(
  agreement: CommissionAgreementSnapshot,
  at: Date,
  templateId?: string | null,
  productType?: string | null,
  businessCategory?: string | null,
  creatorUserId?: string | null
): boolean {
  if (!agreement.isActive) return false;
  if (agreement.proposedForFounderReview) return false;
  if (agreement.effectiveFrom > at) return false;
  if (agreement.effectiveTo && agreement.effectiveTo <= at) return false;
  if (agreement.templateId && agreement.templateId !== templateId) return false;
  if (agreement.productType && agreement.productType !== productType) return false;
  if (agreement.creatorUserId && agreement.creatorUserId !== creatorUserId) return false;
  if (agreement.businessCategory && businessCategory && agreement.businessCategory !== businessCategory) {
    return false;
  }
  if (
    agreement.businessCategory &&
    !businessCategory &&
    agreement.templateId == null &&
    agreement.productType == null &&
    agreement.creatorUserId == null
  ) {
    return false;
  }
  return true;
}

function agreementRank(row: CommissionAgreementSnapshot): number {
  return (
    (row.templateId ? 8 : 0) +
    (row.creatorUserId ? 6 : 0) +
    (row.productType ? 4 : 0) +
    (row.businessCategory ? 2 : 0) +
    (row.promotional ? 1 : 0)
  );
}

/**
 * Template-specific exception wins, then creator-specific, then product-type,
 * then business category, then global default. Proposed-only rows never win.
 */
export function selectCommissionAgreement(
  agreements: CommissionAgreementSnapshot[],
  at: Date,
  templateId?: string | null,
  productType?: string | null,
  businessCategory?: string | null,
  creatorUserId?: string | null
): CommissionAgreementSnapshot | null {
  const eligible = agreements.filter((row) =>
    agreementAppliesAt(row, at, templateId, productType, businessCategory, creatorUserId)
  );
  const ranked = [...eligible].sort((a, b) => {
    const aScore = agreementRank(a);
    const bScore = agreementRank(b);
    if (aScore !== bScore) return bScore - aScore;
    return b.effectiveFrom.getTime() - a.effectiveFrom.getTime();
  });
  return ranked[0] ?? null;
}

export function defaultActiveTemplateAgreement(at = new Date()): CommissionAgreementSnapshot {
  return {
    id: DEFAULT_TEMPLATE_AGREEMENT_ID,
    creatorShareBps: DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
    platformShareBps: DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
    holdDays: 7,
    isActive: true,
    effectiveFrom: new Date("2020-01-01T00:00:00.000Z"),
    effectiveTo: null,
    templateId: null,
    productType: null,
    businessCategory: "CREATOR_TEMPLATE",
    creatorUserId: null,
    promotional: false,
    minPriceMinor: null,
    maxPriceMinor: null,
    proposedForFounderReview: false,
  };
}

/**
 * Resolve the agreement for a template sale. Falls back to the live 15/85 default
 * so paid sales are not blocked waiting for a separate admin activation or a
 * "proposed for founder review" row.
 */
export function resolveTemplateSaleAgreement(
  agreements: CommissionAgreementSnapshot[],
  at: Date,
  templateId?: string | null,
  productType?: string | null,
  creatorUserId?: string | null
): CommissionAgreementSnapshot {
  return (
    selectCommissionAgreement(agreements, at, templateId, productType, "CREATOR_TEMPLATE", creatorUserId) ??
    defaultActiveTemplateAgreement(at)
  );
}

export function earningAvailableAt(purchasedAt: Date, holdDays: number): Date {
  const days = Math.max(0, Math.trunc(holdDays));
  return new Date(purchasedAt.getTime() + days * 24 * 60 * 60 * 1000);
}

export const CREATOR_EARNING_STATUSES = [
  "PENDING",
  "AVAILABLE",
  "RESERVED",
  "WITHDRAWABLE",
  "REVERSED",
] as const;

export type CreatorEarningStatus = (typeof CREATOR_EARNING_STATUSES)[number];

export function resolveEarningStatus(input: {
  reversed: boolean;
  reserved: boolean;
  availableAt: Date;
  now: Date;
  withdrawalsEnabled: boolean;
}): CreatorEarningStatus {
  if (input.reversed) return "REVERSED";
  if (input.reserved) return "RESERVED";
  if (input.now < input.availableAt) return "PENDING";
  if (input.withdrawalsEnabled) return "WITHDRAWABLE";
  return "AVAILABLE";
}
