/**
 * Authoritative CeleWallet Chart of Accounts, Balance Buckets &
 * 14-State Financial Transaction Lifecycle State Machine (Phase 10.2).
 */

import { CeleWalletError } from "@/lib/celewallet/pg-pool";

export type CwEnvironment = "SANDBOX" | "LIVE";

export type CwAccountClass = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export type CwNormalBalance = "DEBIT" | "CREDIT";

export type CwAccountType =
  | "PERSONAL_USER"
  | "VERIFIED_MERCHANT"
  | "ORGANIZATION"
  | "PLATFORM_OPERATIONS"
  | "PROVIDER_CLEARING"
  | "PROVIDER_SETTLEMENT"
  | "CUSTOMER_FUNDS_SAFEGUARDING"
  | "REFUND_CLEARING"
  | "DISPUTE_HOLD"
  | "PLATFORM_FEE_REVENUE"
  | "PROVIDER_FEE_EXPENSE"
  | "PROMOTIONAL_CREDITS";

export type CwBalanceBucket =
  | "AVAILABLE"
  | "PENDING"
  | "RESERVED"
  | "RESTRICTED"
  | "SYSTEM";

export type CwAccountStatus = "ACTIVE" | "RESTRICTED" | "FROZEN" | "CLOSED";
export type CwDirection = "DEBIT" | "CREDIT";

export type CwTransactionType =
  | "INTERNAL_TRANSFER"
  | "SANDBOX_CREDIT"
  | "BUCKET_RESERVE"
  | "BUCKET_RELEASE"
  | "PENDING_SETTLEMENT"
  | "REVERSAL"
  | "REFUND"
  | "ADMIN_ADJUSTMENT"
  | "EXTERNAL_DEPOSIT"
  | "EXTERNAL_WITHDRAWAL"
  | "MERCHANT_PAYMENT";

/**
 * Complete 14-state Financial Transaction Lifecycle.
 */
export type CwTransactionStatus =
  | "CREATED"
  | "AWAITING_AUTHORIZATION"
  | "AUTHORIZED"
  | "PROCESSING"
  | "PENDING_SETTLEMENT"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED"
  | "REVERSED"
  | "REFUNDED"
  | "DISPUTED"
  | "RESTRICTED"
  | "UNKNOWN_OUTCOME";

export interface ChartOfAccountsSpec {
  accountType: CwAccountType;
  accountClass: CwAccountClass;
  normalBalance: CwNormalBalance;
  defaultAllowNegative: boolean;
  withdrawable: boolean;
  description: string;
}

export const CELEWALLET_CHART_OF_ACCOUNTS: Readonly<Record<CwAccountType, ChartOfAccountsSpec>> = {
  PERSONAL_USER: {
    accountType: "PERSONAL_USER",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: false,
    withdrawable: true,
    description: "Individual customer wallet liability segregated across Available/Pending/Reserved/Restricted buckets.",
  },
  VERIFIED_MERCHANT: {
    accountType: "VERIFIED_MERCHANT",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: false,
    withdrawable: true,
    description: "Verified CeleBusiness merchant wallet liability for QR and invoice collections.",
  },
  ORGANIZATION: {
    accountType: "ORGANIZATION",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: false,
    withdrawable: true,
    description: "Organization multi-user treasury wallet liability.",
  },
  PLATFORM_OPERATIONS: {
    accountType: "PLATFORM_OPERATIONS",
    accountClass: "EQUITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "Platform operating equity & reserve account.",
  },
  PROVIDER_CLEARING: {
    accountType: "PROVIDER_CLEARING",
    accountClass: "ASSET",
    normalBalance: "DEBIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "External payment rail / sandbox funding clearing contra account.",
  },
  PROVIDER_SETTLEMENT: {
    accountType: "PROVIDER_SETTLEMENT",
    accountClass: "ASSET",
    normalBalance: "DEBIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "Receivable / payable settlement account with licensed PSPs & MoMo partners.",
  },
  CUSTOMER_FUNDS_SAFEGUARDING: {
    accountType: "CUSTOMER_FUNDS_SAFEGUARDING",
    accountClass: "ASSET",
    normalBalance: "DEBIT",
    defaultAllowNegative: false,
    withdrawable: false,
    description: "Ring-fenced safeguarding asset backing customer stored-value liabilities.",
  },
  REFUND_CLEARING: {
    accountType: "REFUND_CLEARING",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "Transient clearing account for authorized refund processing.",
  },
  DISPUTE_HOLD: {
    accountType: "DISPUTE_HOLD",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: false,
    withdrawable: false,
    description: "Segregated liability holding disputed funds until resolution.",
  },
  PLATFORM_FEE_REVENUE: {
    accountType: "PLATFORM_FEE_REVENUE",
    accountClass: "REVENUE",
    normalBalance: "CREDIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "Earned platform fee revenue (0 for eligible free internal transfers).",
  },
  PROVIDER_FEE_EXPENSE: {
    accountType: "PROVIDER_FEE_EXPENSE",
    accountClass: "EXPENSE",
    normalBalance: "DEBIT",
    defaultAllowNegative: true,
    withdrawable: false,
    description: "External provider / rail processing fee expense.",
  },
  PROMOTIONAL_CREDITS: {
    accountType: "PROMOTIONAL_CREDITS",
    accountClass: "LIABILITY",
    normalBalance: "CREDIT",
    defaultAllowNegative: false,
    withdrawable: false,
    description: "Non-withdrawable promotional credit liability governed by explicit redemption rules.",
  },
};

export function normalBalanceForClass(accountClass: CwAccountClass): CwNormalBalance {
  return accountClass === "ASSET" || accountClass === "EXPENSE" ? "DEBIT" : "CREDIT";
}

export function computeSignedBalanceDelta(
  accountClass: CwAccountClass,
  direction: CwDirection,
  amountMinor: bigint
): bigint {
  return normalBalanceForClass(accountClass) === direction ? amountMinor : -amountMinor;
}

const ALLOWED_TX_TRANSITIONS: Readonly<Record<CwTransactionStatus, readonly CwTransactionStatus[]>> = {
  CREATED: ["AWAITING_AUTHORIZATION", "AUTHORIZED", "CANCELLED", "EXPIRED", "RESTRICTED", "FAILED"],
  AWAITING_AUTHORIZATION: ["AUTHORIZED", "CANCELLED", "EXPIRED", "RESTRICTED", "FAILED"],
  AUTHORIZED: ["PROCESSING", "CANCELLED", "EXPIRED", "RESTRICTED"],
  PROCESSING: ["PENDING_SETTLEMENT", "COMPLETED", "FAILED", "UNKNOWN_OUTCOME", "RESTRICTED"],
  PENDING_SETTLEMENT: ["COMPLETED", "FAILED", "REVERSED", "UNKNOWN_OUTCOME", "DISPUTED", "RESTRICTED"],
  COMPLETED: ["REVERSED", "REFUNDED", "DISPUTED"],
  FAILED: [],
  CANCELLED: [],
  EXPIRED: [],
  REVERSED: [],
  REFUNDED: [],
  DISPUTED: ["COMPLETED", "REFUNDED", "REVERSED", "RESTRICTED"],
  RESTRICTED: ["PROCESSING", "CANCELLED", "FAILED", "REVERSED"],
  // Unknown external outcome MUST enter reconciliation — never blindly retried into duplicate debit.
  UNKNOWN_OUTCOME: ["COMPLETED", "FAILED", "REVERSED", "DISPUTED", "PENDING_SETTLEMENT"],
};

export function canTransitionTransactionStatus(
  from: CwTransactionStatus,
  to: CwTransactionStatus
): boolean {
  return ALLOWED_TX_TRANSITIONS[from].includes(to);
}

export function assertTransactionStatusTransition(
  from: CwTransactionStatus,
  to: CwTransactionStatus
): void {
  if (!canTransitionTransactionStatus(from, to)) {
    throw new CeleWalletError(
      "INVALID_STATE_TRANSITION",
      `Financial transaction cannot transition from ${from} to ${to}.`,
      409
    );
  }
}

/**
 * Network timeout rule:
 * A network timeout during external rail execution MUST NEVER be treated as
 * an automatic FAILED status; it MUST enter UNKNOWN_OUTCOME reconciliation.
 */
export function classifyNetworkTimeoutOutcome(): {
  nextStatus: "UNKNOWN_OUTCOME";
  allowBlindRetry: false;
  requiresReconciliation: true;
  reason: string;
} {
  return {
    nextStatus: "UNKNOWN_OUTCOME",
    allowBlindRetry: false,
    requiresReconciliation: true,
    reason:
      "Network timeout outcome is indeterminate; transaction entered UNKNOWN_OUTCOME for provider status reconciliation.",
  };
}
