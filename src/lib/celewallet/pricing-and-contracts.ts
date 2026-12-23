/**
 * Configurable Pricing/Fee Engine, KYC/KYB Regulatory Contracts,
 * External Payment Provider Abstraction, CeleMe Financial Messaging Contracts,
 * CelePay Namespaced QR Contracts, Statement Export Contracts & CeleAI Financial
 * Safety Contracts (Phase 10.2).
 *
 * All live real-money rails remain disabled until explicit regulatory approval.
 */

import type { CwTransactionStatus } from "@/lib/celewallet/accounting-types";
import { CELEPAY_PRODUCT_NAME, celepayCopy } from "@/lib/fintech/celepay-wallet";

const ZERO = BigInt(0);
const HALF_BPS = BigInt(5000);
const BPS_BASE = BigInt(10000);

// ---------------------------------------------------------------------------
// 1. Configurable Multi-Component Fee Engine (Zero-Fee Internal P2P Policy)
// ---------------------------------------------------------------------------

export type FinancialRailType =
  | "INTERNAL_WALLET_P2P"
  | "INTERNAL_MERCHANT_QR"
  | "EXTERNAL_MOMO_COLLECTION"
  | "EXTERNAL_MOMO_DISBURSEMENT"
  | "EXTERNAL_BANK_DISBURSEMENT"
  | "EXTERNAL_CARD_COLLECTION"
  | "CROSS_CURRENCY_FX";

export interface FeePolicyConfig {
  rail: FinancialRailType;
  currency: string;
  platformFeeBps: number;
  platformFlatMinor: bigint;
  platformCapMinor: bigint | null;
  externalProviderFeeBps: number;
  externalProviderFlatMinor: bigint;
  merchantServiceFeeBps: number;
  statutoryTaxBps: number;
  fxSpreadBps: number;
  promotionalWaiverActive: boolean;
}

export interface TransparentFeeBreakdown {
  rail: FinancialRailType;
  currency: string;
  principalMinor: bigint;
  platformFeeMinor: bigint;
  externalProviderFeeMinor: bigint;
  merchantServiceFeeMinor: bigint;
  statutoryTaxMinor: bigint;
  fxConversionFeeMinor: bigint;
  promotionalWaiverMinor: bigint;
  totalChargesMinor: bigint;
  totalDebitMinor: bigint;
  recipientCreditMinor: bigint;
  /** True ONLY when literally zero unavoidable fees apply. Never true if external charges > 0. */
  isCompletelyFree: boolean;
  disclosureLines: readonly string[];
}

export const DEFAULT_CELEWALLET_FEE_POLICIES: Readonly<Record<FinancialRailType, FeePolicyConfig>> = {
  INTERNAL_WALLET_P2P: {
    rail: "INTERNAL_WALLET_P2P",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: ZERO,
    externalProviderFeeBps: 0,
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  INTERNAL_MERCHANT_QR: {
    rail: "INTERNAL_MERCHANT_QR",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    externalProviderFeeBps: 0,
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 75, // 0.75% configurable merchant service charge
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  EXTERNAL_MOMO_COLLECTION: {
    rail: "EXTERNAL_MOMO_COLLECTION",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    externalProviderFeeBps: 150, // 1.50% unavoidable provider estimate
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  EXTERNAL_MOMO_DISBURSEMENT: {
    rail: "EXTERNAL_MOMO_DISBURSEMENT",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: BigInt(100),
    platformCapMinor: null,
    externalProviderFeeBps: 100,
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  EXTERNAL_BANK_DISBURSEMENT: {
    rail: "EXTERNAL_BANK_DISBURSEMENT",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: BigInt(500),
    platformCapMinor: null,
    externalProviderFeeBps: 0,
    externalProviderFlatMinor: BigInt(300),
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  EXTERNAL_CARD_COLLECTION: {
    rail: "EXTERNAL_CARD_COLLECTION",
    currency: "GHS",
    platformFeeBps: 0,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    externalProviderFeeBps: 195,
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 0,
    promotionalWaiverActive: false,
  },
  CROSS_CURRENCY_FX: {
    rail: "CROSS_CURRENCY_FX",
    currency: "GHS",
    platformFeeBps: 25,
    platformFlatMinor: ZERO,
    platformCapMinor: null,
    externalProviderFeeBps: 100,
    externalProviderFlatMinor: ZERO,
    merchantServiceFeeBps: 0,
    statutoryTaxBps: 0,
    fxSpreadBps: 120,
    promotionalWaiverActive: false,
  },
};

function calcBps(principalMinor: bigint, bps: number): bigint {
  if (bps <= 0) return ZERO;
  return (principalMinor * BigInt(bps) + HALF_BPS) / BPS_BASE;
}

export function quoteCeleWalletFees(
  principalMinor: bigint,
  policy: FeePolicyConfig
): TransparentFeeBreakdown {
  if (principalMinor <= ZERO) {
    throw new Error("principalMinor must be a strictly positive integer");
  }

  let rawPlatform = calcBps(principalMinor, policy.platformFeeBps) + policy.platformFlatMinor;
  if (policy.platformCapMinor !== null && rawPlatform > policy.platformCapMinor) {
    rawPlatform = policy.platformCapMinor;
  }

  const promotionalWaiverMinor = policy.promotionalWaiverActive ? rawPlatform : ZERO;
  const platformFeeMinor = rawPlatform - promotionalWaiverMinor;
  const externalProviderFeeMinor =
    calcBps(principalMinor, policy.externalProviderFeeBps) + policy.externalProviderFlatMinor;
  const merchantServiceFeeMinor = calcBps(principalMinor, policy.merchantServiceFeeBps);
  const statutoryTaxMinor = calcBps(principalMinor, policy.statutoryTaxBps);
  const fxConversionFeeMinor = calcBps(principalMinor, policy.fxSpreadBps);

  // Merchant service fee is deducted from merchant settlement; payer pays principal + payer-side charges.
  const payerCharges =
    platformFeeMinor + externalProviderFeeMinor + statutoryTaxMinor + fxConversionFeeMinor;
  const totalChargesMinor = payerCharges + merchantServiceFeeMinor;
  const totalDebitMinor = principalMinor + payerCharges;
  const recipientCreditMinor = principalMinor - merchantServiceFeeMinor;
  const isCompletelyFree = totalChargesMinor === ZERO;

  const disclosureLines: string[] = [];
  if (policy.rail === "INTERNAL_WALLET_P2P" && isCompletelyFree) {
    disclosureLines.push(
      celepayCopy("internalFeeDisclosure", "en", { product: CELEPAY_PRODUCT_NAME })
    );
  } else {
    disclosureLines.push(`Platform fee: ${platformFeeMinor.toString()} minor units`);
    if (externalProviderFeeMinor > ZERO) {
      disclosureLines.push(
        `External provider charge: ${externalProviderFeeMinor.toString()} minor units (unavoidable third-party rail cost)`
      );
    }
    if (merchantServiceFeeMinor > ZERO) {
      disclosureLines.push(`Merchant service charge: ${merchantServiceFeeMinor.toString()} minor units`);
    }
    if (statutoryTaxMinor > ZERO) {
      disclosureLines.push(`Statutory tax / levy: ${statutoryTaxMinor.toString()} minor units`);
    }
    if (fxConversionFeeMinor > ZERO) {
      disclosureLines.push(`FX conversion charge: ${fxConversionFeeMinor.toString()} minor units`);
    }
    if (promotionalWaiverMinor > ZERO) {
      disclosureLines.push(`Promotional fee waiver applied: -${promotionalWaiverMinor.toString()} minor units`);
    }
  }

  return {
    rail: policy.rail,
    currency: policy.currency,
    principalMinor,
    platformFeeMinor,
    externalProviderFeeMinor,
    merchantServiceFeeMinor,
    statutoryTaxMinor,
    fxConversionFeeMinor,
    promotionalWaiverMinor,
    totalChargesMinor,
    totalDebitMinor,
    recipientCreditMinor,
    isCompletelyFree,
    disclosureLines,
  };
}

// ---------------------------------------------------------------------------
// 2. KYC / KYB & Regulatory Readiness Contracts (Zero Fabricated Results)
// ---------------------------------------------------------------------------

export type KycVerificationTier = "TIER_0_UNVERIFIED" | "TIER_1_BASIC" | "TIER_2_GHANA_CARD" | "TIER_3_ENHANCED_KYB";
export type VerificationProviderStatus = "NOT_STARTED" | "PENDING_PROVIDER" | "VERIFIED" | "REJECTED" | "MANUAL_REVIEW";

export interface KycKybVerificationContract {
  subjectId: string;
  subjectKind: "INDIVIDUAL" | "BUSINESS";
  tier: KycVerificationTier;
  ghanaCardCheckStatus: VerificationProviderStatus;
  sanctionsScreeningStatus: VerificationProviderStatus;
  pepScreeningStatus: VerificationProviderStatus;
  customerRiskRating: "LOW" | "MEDIUM" | "HIGH" | "UNRATED";
  consentRecordedAt: string | null;
  retentionPolicyCode: string;
  providerReference: string | null;
}

export interface KycProviderAdapter {
  readonly providerId: string;
  readonly sandboxOnly: boolean;
  submitGhanaCardCheck(input: { userId: string; consentId: string }): Promise<{
    status: "PENDING_PROVIDER" | "REJECTED";
    providerReference: string;
  }>;
  screenSanctionsAndPep(input: { subjectId: string; fullName: string; countryCode: string }): Promise<{
    sanctions: VerificationProviderStatus;
    pep: VerificationProviderStatus;
  }>;
}

// ---------------------------------------------------------------------------
// 3. Modular External Payment Provider Abstraction (Sandbox Only in Phase 10.2)
// ---------------------------------------------------------------------------

export type ExternalPaymentPartner =
  | "MTN_MOMO"
  | "TELECEL_CASH"
  | "AT_MONEY"
  | "GHANA_BANK_RAIL"
  | "PAYSTACK"
  | "HUBTEL"
  | "FLUTTERWAVE"
  | "GHIPSS";

export interface PaymentProviderAdapter {
  readonly partner: ExternalPaymentPartner;
  readonly mode: "SANDBOX";
  /** Collection credentials NEVER imply stored-value or disbursement authorization. */
  readonly authorizedCapabilities: {
    collections: boolean;
    disbursements: boolean;
    accountVerification: boolean;
    refunds: boolean;
    settlementReporting: boolean;
  };
  initiateCollection(input: {
    reference: string;
    amountMinor: bigint;
    currency: string;
    payerIdentifier: string;
  }): Promise<{ providerRef: string; status: "PENDING_SETTLEMENT" | "UNKNOWN_OUTCOME" }>;
  initiateDisbursement(input: {
    reference: string;
    amountMinor: bigint;
    currency: string;
    destinationRef: string;
  }): Promise<{ providerRef: string; status: "PENDING_SETTLEMENT" | "UNKNOWN_OUTCOME" }>;
  verifyAccount(input: { accountRef: string; institutionCode: string }): Promise<{
    verified: boolean;
    accountHolderName: string | null;
  }>;
  verifyTransaction(providerRef: string): Promise<{
    status: "COMPLETED" | "FAILED" | "PENDING_SETTLEMENT" | "UNKNOWN_OUTCOME";
    settledAmountMinor: bigint | null;
  }>;
  initiateRefund(input: { originalProviderRef: string; amountMinor: bigint; reason: string }): Promise<{
    refundRef: string;
    status: "PENDING_SETTLEMENT" | "UNKNOWN_OUTCOME";
  }>;
  fetchSettlementReport(dateIso: string): Promise<{
    reportId: string;
    currency: string;
    settledCount: number;
    settledTotalMinor: bigint;
  }>;
}

// ---------------------------------------------------------------------------
// 4. CeleMe Financial Messaging Contracts (Authoritative Reference Only)
// ---------------------------------------------------------------------------

export type CeleMeFinancialCardKind =
  | "SEND_MONEY"
  | "REQUEST_MONEY"
  | "SPLIT_BILL"
  | "DIGITAL_GIFT"
  | "GROUP_CONTRIBUTION"
  | "INVOICE"
  | "EVENT_CONTRIBUTION"
  | "PAYMENT_REMINDER"
  | "TRANSACTION_RECEIPT"
  | "REFUND_REQUEST";

export interface CeleMeFinancialMessageCardContract {
  cardKind: CeleMeFinancialCardKind;
  /** Authoritative CeleWallet transaction reference — message NEVER owns or mutates balance. */
  transactionId: string;
  transactionReference: string;
  authoritativeStatus: CwTransactionStatus;
  currency: string;
  amountMinor: bigint;
  senderUserId: string;
  recipientUserId: string;
  /** Deleting the chat message MUST NEVER delete or alter the referenced financial transaction. */
  deletingMessageDeletesTransaction: false;
  messageMayMutateBalanceDirectly: false;
}

// ---------------------------------------------------------------------------
// 5. CelePay Financial QR & Statement Export Contracts
// ---------------------------------------------------------------------------

export type CelePayFinancialQrKind =
  | "PERSONAL_RECEIVE_QR"
  | "MERCHANT_QR"
  | "FIXED_AMOUNT_QR"
  | "INVOICE_QR"
  | "PAYMENT_REQUEST_QR"
  | "DYNAMIC_PAY_VENDOR_QR"
  | "GROUP_CONTRIBUTION_QR"
  | "EVENT_PAYMENT_QR";

export interface DynamicPayVendorTokenContract {
  tokenId: string;
  payerUserId: string;
  maxAmountMinor: bigint;
  currency: string;
  singleUse: true;
  expiresAtIso: string;
  requiresExplicitConfirmationBeforeDebit: true;
}

export interface StatementExportRequestContract {
  userId: string;
  format: "PDF" | "CSV";
  currency: string;
  fromIso: string;
  toIso: string;
  environment: "SANDBOX" | "LIVE";
  /** Phase 10.3 deliverable — contract prepared in Phase 10.2. */
  implementedInPhase: "10.3";
}

// ---------------------------------------------------------------------------
// 6. CeleAI Financial Safety Contract
// ---------------------------------------------------------------------------

export type CeleAiFinancialCapability =
  | "SPENDING_EXPLANATION"
  | "FINANCIAL_SUMMARY"
  | "TRANSACTION_SEARCH"
  | "BUDGET_ASSISTANCE"
  | "MERCHANT_INSIGHTS"
  | "FRAUD_ALERT_EXPLANATION"
  | "PAYMENT_NAVIGATION_ASSISTANCE"
  | "CUSTOMER_SUPPORT";

export interface CeleAiFinancialSafetyPolicy {
  readonly allowedReadOnlyCapabilities: readonly CeleAiFinancialCapability[];
  readonly mayMutateLedgerDirectly: false;
  readonly mayBypassPaymentPinOrStepUp: false;
  readonly mayAccessUnrelatedAccounts: false;
  readonly mayExecutePaymentWithoutExplicitConfirmation: false;
  readonly mayFabricateBalancesOrStatuses: false;
  readonly receivesRawPinOrFullPan: false;
}

export const CELEAI_FINANCIAL_SAFETY_POLICY: CeleAiFinancialSafetyPolicy = {
  allowedReadOnlyCapabilities: [
    "SPENDING_EXPLANATION",
    "FINANCIAL_SUMMARY",
    "TRANSACTION_SEARCH",
    "BUDGET_ASSISTANCE",
    "MERCHANT_INSIGHTS",
    "FRAUD_ALERT_EXPLANATION",
    "PAYMENT_NAVIGATION_ASSISTANCE",
    "CUSTOMER_SUPPORT",
  ],
  mayMutateLedgerDirectly: false,
  mayBypassPaymentPinOrStepUp: false,
  mayAccessUnrelatedAccounts: false,
  mayExecutePaymentWithoutExplicitConfirmation: false,
  mayFabricateBalancesOrStatuses: false,
  receivesRawPinOrFullPan: false,
};
