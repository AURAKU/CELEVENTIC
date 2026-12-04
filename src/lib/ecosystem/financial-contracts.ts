/**
 * Authoritative financial & double-entry ledger contracts for CeleWallet / CelePay.
 *
 * Phase 1 defines the strict domain invariants, currency-safe integer minor-unit
 * math, balance bucket segregation, and configurable pricing contracts.
 * Actual live money posting remains disabled until Phase 2+ and regulatory sign-off.
 */

const ZERO = BigInt(0);
const HALF_BPS_ROUND = BigInt(5000);
const BPS_DENOM = BigInt(10000);

export type LedgerAccountClass = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";

export type LedgerNormalBalance = "DEBIT" | "CREDIT";

export type AccountBalancePolicy =
  | "NON_NEGATIVE_SPENDABLE"
  | "ALLOW_NEGATIVE_CONTRA"
  | "RECONCILIATION_ONLY";

export type LedgerAccountPurpose =
  | "USER_AVAILABLE"
  | "USER_PENDING"
  | "USER_RESERVED"
  | "USER_RESTRICTED"
  | "MERCHANT_AVAILABLE"
  | "MERCHANT_PENDING"
  | "MERCHANT_SETTLEMENT"
  | "EVENT_PROCEEDS_CLEARING"
  | "PROVIDER_CLEARING"
  | "PROVIDER_SETTLEMENT"
  | "PROVIDER_SANDBOX"
  | "PLATFORM_FEE_REVENUE"
  | "PROVIDER_FEE_EXPENSE"
  | "PLATFORM_EQUITY_RESERVE"
  | "DISPUTE_HOLD"
  | "REFUND_CLEARING";

export type LedgerEntryDirection = "DEBIT" | "CREDIT";

/**
 * Standard accounting normal balance per GL account class:
 * - ASSET & EXPENSE carry a normal DEBIT balance
 * - LIABILITY, EQUITY & REVENUE carry a normal CREDIT balance
 */
export function getNormalBalanceForAccountClass(accountClass: LedgerAccountClass): LedgerNormalBalance {
  return accountClass === "ASSET" || accountClass === "EXPENSE" ? "DEBIT" : "CREDIT";
}

/**
 * Account-specific balance enforcement policy.
 * Customer & merchant spendable buckets strictly enforce non-negative balances,
 * while contra/clearing/equity/reconciliation GL accounts are NOT forced into a
 * blanket non-negative constraint without accounting justification.
 */
export function getBalancePolicyForPurpose(purpose: LedgerAccountPurpose): AccountBalancePolicy {
  switch (purpose) {
    case "USER_AVAILABLE":
    case "USER_PENDING":
    case "USER_RESERVED":
    case "MERCHANT_AVAILABLE":
    case "MERCHANT_PENDING":
    case "MERCHANT_SETTLEMENT":
      return "NON_NEGATIVE_SPENDABLE";
    case "PROVIDER_CLEARING":
    case "PROVIDER_SETTLEMENT":
    case "PROVIDER_SANDBOX":
    case "EVENT_PROCEEDS_CLEARING":
    case "REFUND_CLEARING":
    case "PLATFORM_EQUITY_RESERVE":
      return "ALLOW_NEGATIVE_CONTRA";
    default:
      return "RECONCILIATION_ONLY";
  }
}

/**
 * Computes signed delta for an account given its normal balance and posting direction.
 */
export function signedMinorDelta(
  accountClass: LedgerAccountClass,
  direction: LedgerEntryDirection,
  amountMinor: bigint
): bigint {
  const normal = getNormalBalanceForAccountClass(accountClass);
  return direction === normal ? amountMinor : -amountMinor;
}

/**
 * Validates whether applying a line to an account obeys that account's balance policy.
 */
export function validateAccountBalanceChange(input: {
  accountClass: LedgerAccountClass;
  purpose: LedgerAccountPurpose;
  currentBalanceMinor: bigint;
  direction: LedgerEntryDirection;
  amountMinor: bigint;
}): { allowed: boolean; nextBalanceMinor: bigint; error?: string } {
  const delta = signedMinorDelta(input.accountClass, input.direction, input.amountMinor);
  const nextBalanceMinor = input.currentBalanceMinor + delta;
  const policy = getBalancePolicyForPurpose(input.purpose);

  if (policy === "NON_NEGATIVE_SPENDABLE" && nextBalanceMinor < ZERO) {
    return {
      allowed: false,
      nextBalanceMinor,
      error: `Insufficient spendable balance on ${input.purpose}: resulting balance (${nextBalanceMinor}) cannot be negative.`,
    };
  }

  return { allowed: true, nextBalanceMinor };
}

/**
 * Reconciles an authoritative balance projection against immutable posted journal lines.
 */
export function reconcileBalanceFromJournalLines(
  accountClass: LedgerAccountClass,
  lines: readonly Pick<LedgerJournalLineDraft, "direction" | "amountMinor">[],
  projectedBalanceMinor: bigint
): { reconciled: boolean; computedBalanceMinor: bigint; driftMinor: bigint } {
  let computedBalanceMinor = ZERO;
  for (const line of lines) {
    computedBalanceMinor += signedMinorDelta(accountClass, line.direction, line.amountMinor);
  }
  const driftMinor = projectedBalanceMinor - computedBalanceMinor;
  return {
    reconciled: driftMinor === ZERO,
    computedBalanceMinor,
    driftMinor,
  };
}

export interface LedgerJournalLineDraft {
  accountId: string;
  direction: LedgerEntryDirection;
  /** Strictly positive integer minor units (e.g. pesewas for GHS, cents for USD). */
  amountMinor: bigint;
  currency: string;
  memo?: string;
}

export interface LedgerJournalEntryDraft {
  idempotencyKey: string;
  currency: string;
  mode: "SANDBOX" | "LIVE";
  reference: string;
  reversesEntryId?: string | null;
  lines: readonly LedgerJournalLineDraft[];
}

export interface JournalValidationResult {
  valid: boolean;
  totalDebitsMinor: bigint;
  totalCreditsMinor: bigint;
  error?: string;
}

/**
 * Enforces non-negotiable double-entry invariants:
 * - At least 2 lines
 * - Every amount is a strictly positive integer (`bigint > 0`)
 * - Single currency across header and every line (no cross-currency leaks)
 * - Sum of DEBIT lines === Sum of CREDIT lines
 */
export function validateBalancedJournalEntry(draft: LedgerJournalEntryDraft): JournalValidationResult {
  if (!draft.idempotencyKey?.trim()) {
    return { valid: false, totalDebitsMinor: ZERO, totalCreditsMinor: ZERO, error: "idempotencyKey is required." };
  }
  const currency = draft.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { valid: false, totalDebitsMinor: ZERO, totalCreditsMinor: ZERO, error: "Invalid ISO-4217 currency code." };
  }
  if (!draft.lines || draft.lines.length < 2) {
    return {
      valid: false,
      totalDebitsMinor: ZERO,
      totalCreditsMinor: ZERO,
      error: "A double-entry journal entry requires at least two lines.",
    };
  }

  let totalDebitsMinor = ZERO;
  let totalCreditsMinor = ZERO;

  for (const line of draft.lines) {
    if (line.currency.trim().toUpperCase() !== currency) {
      return {
        valid: false,
        totalDebitsMinor,
        totalCreditsMinor,
        error: `Cross-currency journal line rejected (${line.currency} vs ${currency}).`,
      };
    }
    if (line.amountMinor <= ZERO) {
      return {
        valid: false,
        totalDebitsMinor,
        totalCreditsMinor,
        error: "Journal line amountMinor must be a strictly positive integer.",
      };
    }
    if (line.direction === "DEBIT") {
      totalDebitsMinor += line.amountMinor;
    } else if (line.direction === "CREDIT") {
      totalCreditsMinor += line.amountMinor;
    } else {
      return { valid: false, totalDebitsMinor, totalCreditsMinor, error: "Invalid journal line direction." };
    }
  }

  if (totalDebitsMinor !== totalCreditsMinor) {
    return {
      valid: false,
      totalDebitsMinor,
      totalCreditsMinor,
      error: `Unbalanced journal entry: debits (${totalDebitsMinor}) !== credits (${totalCreditsMinor}).`,
    };
  }

  return { valid: true, totalDebitsMinor, totalCreditsMinor };
}

export type TransferRailKind =
  | "INTERNAL_P2P"
  | "INTERNAL_MERCHANT_QR"
  | "EXTERNAL_MOMO_DEPOSIT"
  | "EXTERNAL_MOMO_WITHDRAWAL"
  | "EXTERNAL_BANK_WITHDRAWAL"
  | "EXTERNAL_CARD_DEPOSIT";

export interface PricingRule {
  rail: TransferRailKind;
  currency: string;
  /** Basis points (100 bps = 1.00%). 0 for eligible free internal transfers. */
  platformFeeBps: number;
  platformFlatMinor: bigint;
  platformCapMinor: bigint | null;
  /** Estimated external provider fee disclosed transparently & booked to PROVIDER_FEE_EXPENSE. */
  estimatedProviderFeeBps: number;
  estimatedProviderFlatMinor: bigint;
  promotionalWaiverActive?: boolean;
}

export interface TransferFeeQuote {
  rail: TransferRailKind;
  currency: string;
  principalMinor: bigint;
  platformFeeMinor: bigint;
  disclosedExternalFeeMinor: bigint;
  totalDebitMinor: bigint;
  recipientCreditMinor: bigint;
  estimatedProviderCostMinor: bigint;
  netPlatformMarginMinor: bigint;
  feeWaived: boolean;
}

export const DEFAULT_ECOSYSTEM_PRICING_RULES: Readonly<Record<TransferRailKind, PricingRule>> = {
  INTERNAL_P2P: {
    rail: "INTERNAL_P2P",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: ZERO,
    estimatedProviderFeeBps: 0,
    estimatedProviderFlatMinor: ZERO,
  },
  INTERNAL_MERCHANT_QR: {
    rail: "INTERNAL_MERCHANT_QR",
    currency: "GHS",
    platformFeeBps: 75, // 0.75% configurable competitive merchant fee
    platformFlatMinor: ZERO,
    platformCapMinor: BigInt(2500),
    estimatedProviderFeeBps: 0,
    estimatedProviderFlatMinor: ZERO,
  },
  EXTERNAL_MOMO_DEPOSIT: {
    rail: "EXTERNAL_MOMO_DEPOSIT",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    estimatedProviderFeeBps: 150, // 1.50% transparent external provider cost estimate
    estimatedProviderFlatMinor: ZERO,
  },
  EXTERNAL_MOMO_WITHDRAWAL: {
    rail: "EXTERNAL_MOMO_WITHDRAWAL",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: BigInt(100), // GH₵ 1.00 transparent flat fee example
    platformCapMinor: null,
    estimatedProviderFeeBps: 100,
    estimatedProviderFlatMinor: ZERO,
  },
  EXTERNAL_BANK_WITHDRAWAL: {
    rail: "EXTERNAL_BANK_WITHDRAWAL",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: BigInt(500),
    platformCapMinor: null,
    estimatedProviderFeeBps: 0,
    estimatedProviderFlatMinor: BigInt(300),
  },
  EXTERNAL_CARD_DEPOSIT: {
    rail: "EXTERNAL_CARD_DEPOSIT",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    estimatedProviderFeeBps: 195,
    estimatedProviderFlatMinor: ZERO,
  },
};

function computeBpsMinor(principalMinor: bigint, bps: number): bigint {
  if (bps <= 0) return ZERO;
  return (principalMinor * BigInt(bps) + HALF_BPS_ROUND) / BPS_DENOM;
}

/**
 * Configurable transfer fee & unit-economics calculator.
 * Never disguises external provider costs and supports zero-fee eligible
 * internal transfers via policy rather than hardcoded magic zeroes.
 */
export function evaluateTransferFee(
  principalMinor: bigint,
  rule: PricingRule
): TransferFeeQuote {
  if (principalMinor <= ZERO) {
    throw new Error("principalMinor must be greater than zero");
  }

  let platformFeeMinor = computeBpsMinor(principalMinor, rule.platformFeeBps) + rule.platformFlatMinor;
  if (rule.platformCapMinor !== null && platformFeeMinor > rule.platformCapMinor) {
    platformFeeMinor = rule.platformCapMinor;
  }

  const feeWaived = Boolean(rule.promotionalWaiverActive) && platformFeeMinor > ZERO;
  if (feeWaived) platformFeeMinor = ZERO;

  const estimatedProviderCostMinor =
    computeBpsMinor(principalMinor, rule.estimatedProviderFeeBps) + rule.estimatedProviderFlatMinor;

  const isExternalRail = rule.rail.startsWith("EXTERNAL_");
  const disclosedExternalFeeMinor = isExternalRail ? estimatedProviderCostMinor : ZERO;

  // For merchant QR collections, platform fee is deducted from merchant settlement;
  // for user-initiated transfers/withdrawals, disclosed fees are shown upfront.
  const isMerchantDeduction = rule.rail === "INTERNAL_MERCHANT_QR";
  const totalDebitMinor = isMerchantDeduction
    ? principalMinor
    : principalMinor + platformFeeMinor + disclosedExternalFeeMinor;
  const recipientCreditMinor = isMerchantDeduction
    ? principalMinor - platformFeeMinor
    : principalMinor;

  const netPlatformMarginMinor = platformFeeMinor - (isExternalRail ? ZERO : estimatedProviderCostMinor);

  return {
    rail: rule.rail,
    currency: rule.currency,
    principalMinor,
    platformFeeMinor,
    disclosedExternalFeeMinor,
    totalDebitMinor,
    recipientCreditMinor,
    estimatedProviderCostMinor,
    netPlatformMarginMinor,
    feeWaived,
  };
}
