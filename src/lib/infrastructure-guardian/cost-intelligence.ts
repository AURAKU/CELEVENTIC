/**
 * Infrastructure cost intelligence (GUARDIAN-22).
 * Missing measurements stay UNOBSERVED. They are not reported as zero.
 * This module never purchases, resizes, or provisions infrastructure.
 */

export type MoneyObservation =
  | { kind: "MEASURED"; amountMinor: number; currency: string; source: string }
  | { kind: "ESTIMATE"; amountMinor: number; currency: string; basis: string }
  | { kind: "UNOBSERVED"; reason: string };

export interface BudgetThreshold {
  currency: string;
  limitMinor: number;
}

export interface BudgetEvaluation {
  allowedToRecommendReview: boolean;
  purchaseAuthorized: false;
  reasons: string[];
}

export function unobserved(reason: string): MoneyObservation {
  return { kind: "UNOBSERVED", reason };
}

export function evaluateBudget(
  expenditure: MoneyObservation,
  threshold: BudgetThreshold | null
): BudgetEvaluation {
  const purchaseAuthorized = false as const;
  if (!threshold) {
    return {
      allowedToRecommendReview: false,
      purchaseAuthorized,
      reasons: ["no budget threshold is configured; no capacity purchase is authorized"],
    };
  }
  if (expenditure.kind === "UNOBSERVED") {
    return {
      allowedToRecommendReview: false,
      purchaseAuthorized,
      reasons: [`expenditure is UNOBSERVED (${expenditure.reason}); a missing value is not zero and cannot clear a budget`],
    };
  }
  if (expenditure.currency !== threshold.currency) {
    return {
      allowedToRecommendReview: false,
      purchaseAuthorized,
      reasons: [`currency ${expenditure.currency} does not match threshold currency ${threshold.currency}`],
    };
  }
  if (expenditure.kind === "ESTIMATE") {
    return {
      allowedToRecommendReview: expenditure.amountMinor > threshold.limitMinor,
      purchaseAuthorized,
      reasons: [
        `estimate ${expenditure.amountMinor} ${expenditure.currency} (${expenditure.basis}) is not measured expenditure`,
        "no purchase, resize, or provisioning is authorized",
      ],
    };
  }
  return {
    allowedToRecommendReview: expenditure.amountMinor > threshold.limitMinor,
    purchaseAuthorized,
    reasons: [
      `measured ${expenditure.amountMinor} ${expenditure.currency} from ${expenditure.source}`,
      "no purchase, resize, or provisioning is authorized",
    ],
  };
}
