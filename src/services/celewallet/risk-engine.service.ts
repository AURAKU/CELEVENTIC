/**
 * CeleWallet Explainable Fraud Prevention & Risk Engine (Phase 10.2C).
 *
 * Rules & governance:
 * - Velocity limits, daily & monthly limits by KYC verification tier
 * - Account age, recent password/session invalidation (ATO indicator),
 *   failed PIN attempt velocity, new beneficiary flagging, restricted account
 *   status, and dispute-hold checks
 * - Explainable decisions (`ALLOW | STEP_UP_REQUIRED | MANUAL_REVIEW | BLOCK`)
 *   with structured reason codes recorded in `cw_risk_alerts`
 * - Unusual activity triggers review/step-up rather than blindly asserting confirmed fraud
 * - Supports explicit review & appeal mechanism (`appealRiskAlert`, `resolveRiskAlert`)
 */

import { randomUUID } from "node:crypto";
import type { CwEnvironment } from "@/lib/celewallet/accounting-types";
import type { KycVerificationTier } from "@/lib/celewallet/pricing-and-contracts";
import { CeleWalletError, getCeleWalletPgClient, toBigIntMinor, type CwPgClient } from "@/lib/celewallet/pg-pool";

const ZERO = BigInt(0);

export interface TierLimitPolicy {
  perTransactionMaxMinor: bigint;
  dailyMaxMinor: bigint;
  monthlyMaxMinor: bigint;
  hourlyMaxCount: number;
}

export const TIER_TRANSFER_LIMITS_GHS: Readonly<Record<KycVerificationTier, TierLimitPolicy>> = {
  TIER_0_UNVERIFIED: {
    perTransactionMaxMinor: BigInt(50_000), // GHS 500
    dailyMaxMinor: BigInt(150_000), // GHS 1,500
    monthlyMaxMinor: BigInt(500_000), // GHS 5,000
    hourlyMaxCount: 10,
  },
  TIER_1_BASIC: {
    perTransactionMaxMinor: BigInt(200_000), // GHS 2,000
    dailyMaxMinor: BigInt(500_000), // GHS 5,000
    monthlyMaxMinor: BigInt(2_000_000), // GHS 20,000
    hourlyMaxCount: 20,
  },
  TIER_2_GHANA_CARD: {
    perTransactionMaxMinor: BigInt(1_000_000), // GHS 10,000
    dailyMaxMinor: BigInt(2_500_000), // GHS 25,000
    monthlyMaxMinor: BigInt(10_000_000), // GHS 100,000
    hourlyMaxCount: 40,
  },
  TIER_3_ENHANCED_KYB: {
    perTransactionMaxMinor: BigInt(5_000_000), // GHS 50,000
    dailyMaxMinor: BigInt(15_000_000), // GHS 150,000
    monthlyMaxMinor: BigInt(75_000_000), // GHS 750,000
    hourlyMaxCount: 100,
  },
};

export type RiskDecision = "ALLOW" | "STEP_UP_REQUIRED" | "MANUAL_REVIEW" | "BLOCK";

export interface RiskEvaluationReason {
  code: string;
  severity: "INFO" | "ELEVATED" | "HIGH";
  explanation: string;
}

export interface RiskEvaluationResult {
  decision: RiskDecision;
  riskScore: number;
  reasons: RiskEvaluationReason[];
  alertId: string | null;
  requiresStepUp: boolean;
}

export async function evaluateTransferRisk(
  input: {
    environment: CwEnvironment;
    senderUserId: string;
    recipientUserId: string;
    amountMinor: bigint;
    currency: string;
    verificationTier?: KycVerificationTier;
    accountCreatedAt?: Date | null;
    recentSessionInvalidatedAt?: Date | null;
    openDisputeCount?: number;
    hasRestrictedWalletBucket?: boolean;
    transactionRef?: string | null;
    persistAlert?: boolean;
  },
  client?: CwPgClient
): Promise<RiskEvaluationResult> {
  const pg = client ?? getCeleWalletPgClient();
  const tier = input.verificationTier ?? "TIER_1_BASIC";
  const limits = TIER_TRANSFER_LIMITS_GHS[tier];
  const reasons: RiskEvaluationReason[] = [];
  let riskScore = 0;

  if (input.hasRestrictedWalletBucket) {
    riskScore += 90;
    reasons.push({
      code: "ACCOUNT_RESTRICTED",
      severity: "HIGH",
      explanation: "Sender wallet has a compliance/dispute restriction and cannot originate transfers.",
    });
  }

  if ((input.openDisputeCount ?? 0) > 0) {
    riskScore += 55;
    reasons.push({
      code: "OPEN_DISPUTE_HOLD",
      severity: "HIGH",
      explanation: `Sender has ${input.openDisputeCount} open dispute(s) requiring review before transfer.`,
    });
  }

  if (input.amountMinor > limits.perTransactionMaxMinor) {
    riskScore += 80;
    reasons.push({
      code: "PER_TX_LIMIT_EXCEEDED",
      severity: "HIGH",
      explanation: `Amount exceeds ${tier} single-transfer limit (${limits.perTransactionMaxMinor.toString()} minor units).`,
    });
  }

  // Account age (< 24h) + elevated value check
  if (input.accountCreatedAt) {
    const ageHours = (Date.now() - input.accountCreatedAt.getTime()) / 3_600_000;
    if (ageHours < 24 && input.amountMinor > BigInt(50_000)) {
      riskScore += 25;
      reasons.push({
        code: "NEW_ACCOUNT_HIGH_VALUE",
        severity: "ELEVATED",
        explanation: "Account is under 24 hours old; unusual high-value transfer flagged for extra verification.",
      });
    }
  }

  // Recent password/session reset (ATO indicator)
  if (input.recentSessionInvalidatedAt) {
    const hoursSinceReset = (Date.now() - input.recentSessionInvalidatedAt.getTime()) / 3_600_000;
    if (hoursSinceReset >= 0 && hoursSinceReset < 2) {
      riskScore += 35;
      reasons.push({
        code: "RECENT_SECURITY_EVENT",
        severity: "ELEVATED",
        explanation: "Account credentials/sessions were recently reset; step-up verification advised.",
      });
    }
  }

  // Velocity, daily/monthly totals & new beneficiary query from PostgreSQL
  const [usageRows, pinRows, prevRecipientRows] = await Promise.all([
    pg.$queryRaw<
      Array<{
        hourly_cnt: bigint;
        daily_sum: bigint;
        monthly_sum: bigint;
      }>
    >`
      SELECT
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 hour')::bigint AS hourly_cnt,
        COALESCE(SUM(principal_minor) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours'), 0)::bigint AS daily_sum,
        COALESCE(SUM(principal_minor) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days'), 0)::bigint AS monthly_sum
      FROM cw_financial_transactions
      WHERE environment = ${input.environment}
        AND sender_user_id = ${input.senderUserId}
        AND currency = ${input.currency}
        AND status IN ('COMPLETED', 'PROCESSING', 'PENDING_SETTLEMENT', 'AUTHORIZED')
    `,
    pg.$queryRaw<Array<{ failed_attempts: number }>>`
      SELECT failed_attempts FROM cw_payment_pins WHERE user_id = ${input.senderUserId} LIMIT 1
    `,
    pg.$queryRaw<Array<{ cnt: bigint }>>`
      SELECT COUNT(*)::bigint AS cnt
      FROM cw_financial_transactions
      WHERE environment = ${input.environment}
        AND sender_user_id = ${input.senderUserId}
        AND recipient_user_id = ${input.recipientUserId}
        AND status = 'COMPLETED'
    `,
  ]);

  const usage = usageRows[0] ?? { hourly_cnt: ZERO, daily_sum: ZERO, monthly_sum: ZERO };
  const hourlyCount = Number(toBigIntMinor(usage.hourly_cnt));
  const dailySum = toBigIntMinor(usage.daily_sum);
  const monthlySum = toBigIntMinor(usage.monthly_sum);

  if (hourlyCount >= limits.hourlyMaxCount) {
    riskScore += 60;
    reasons.push({
      code: "HOURLY_VELOCITY_EXCEEDED",
      severity: "HIGH",
      explanation: `Hourly transfer count (${hourlyCount}) reached limit (${limits.hourlyMaxCount}).`,
    });
  }

  if (dailySum + input.amountMinor > limits.dailyMaxMinor) {
    riskScore += 75;
    reasons.push({
      code: "DAILY_LIMIT_EXCEEDED",
      severity: "HIGH",
      explanation: `Daily transfer total would exceed ${tier} daily limit (${limits.dailyMaxMinor.toString()} minor units).`,
    });
  }

  if (monthlySum + input.amountMinor > limits.monthlyMaxMinor) {
    riskScore += 75;
    reasons.push({
      code: "MONTHLY_LIMIT_EXCEEDED",
      severity: "HIGH",
      explanation: `Monthly transfer total would exceed ${tier} monthly limit (${limits.monthlyMaxMinor.toString()} minor units).`,
    });
  }

  const failedPinAttempts = Number(pinRows[0]?.failed_attempts ?? 0);
  if (failedPinAttempts >= 3) {
    riskScore += 30;
    reasons.push({
      code: "REPEATED_PIN_FAILURES",
      severity: "ELEVATED",
      explanation: `${failedPinAttempts} recent failed Payment PIN attempt(s) detected.`,
    });
  }

  const priorTransfersToRecipient = Number(toBigIntMinor(prevRecipientRows[0]?.cnt ?? ZERO));
  if (priorTransfersToRecipient === 0 && input.amountMinor >= BigInt(100_000)) {
    riskScore += 15;
    reasons.push({
      code: "NEW_BENEFICIARY_LARGE_AMOUNT",
      severity: "INFO",
      explanation: "First transfer to this recipient above standard threshold — confirm recipient identity carefully.",
    });
  }

  riskScore = Math.min(100, riskScore);

  let decision: RiskDecision = "ALLOW";
  if (
    input.hasRestrictedWalletBucket ||
    reasons.some((r) =>
      [
        "PER_TX_LIMIT_EXCEEDED",
        "DAILY_LIMIT_EXCEEDED",
        "MONTHLY_LIMIT_EXCEEDED",
        "HOURLY_VELOCITY_EXCEEDED",
      ].includes(r.code)
    )
  ) {
    decision = "BLOCK";
  } else if (riskScore >= 55) {
    decision = "MANUAL_REVIEW";
  } else if (riskScore >= 25) {
    decision = "STEP_UP_REQUIRED";
  }

  let alertId: string | null = null;
  if (input.persistAlert !== false && reasons.length > 0 && decision !== "ALLOW") {
    alertId = `cwr_${randomUUID().replace(/-/g, "")}`;
    await pg.$executeRaw`
      INSERT INTO cw_risk_alerts (
        id, environment, user_id, transaction_ref, decision, risk_score, reasons_json, status
      )
      VALUES (
        ${alertId}, ${input.environment}, ${input.senderUserId},
        ${input.transactionRef ?? null}, ${decision}, ${riskScore},
        ${JSON.stringify(reasons)}::jsonb, 'OPEN'
      )
    `;
  }

  return {
    decision,
    riskScore,
    reasons,
    alertId,
    requiresStepUp: decision === "STEP_UP_REQUIRED",
  };
}

export async function appealRiskAlert(
  input: { alertId: string; userId: string; appealReason: string },
  client?: CwPgClient
): Promise<{ alertId: string; status: "APPEALED" }> {
  const pg = client ?? getCeleWalletPgClient();
  const updated = await pg.$executeRaw`
    UPDATE cw_risk_alerts
    SET status = 'APPEALED',
        review_notes = ${`Customer appeal: ${input.appealReason}`},
        updated_at = NOW()
    WHERE id = ${input.alertId} AND user_id = ${input.userId} AND status = 'OPEN'
  `;
  if (Number(updated) !== 1) {
    throw new CeleWalletError("NOT_FOUND", "Open risk alert not found for this user.", 404);
  }
  return { alertId: input.alertId, status: "APPEALED" };
}

export async function resolveRiskAlert(
  input: {
    alertId: string;
    reviewerUserId: string;
    outcome: "CLEARED" | "CONFIRMED_BLOCK";
    notes: string;
  },
  client?: CwPgClient
): Promise<{ alertId: string; status: "CLEARED" | "CONFIRMED_BLOCK" }> {
  const pg = client ?? getCeleWalletPgClient();
  const updated = await pg.$executeRaw`
    UPDATE cw_risk_alerts
    SET status = ${input.outcome},
        reviewed_by_user_id = ${input.reviewerUserId},
        review_notes = ${input.notes},
        updated_at = NOW()
    WHERE id = ${input.alertId} AND status IN ('OPEN', 'APPEALED')
  `;
  if (Number(updated) !== 1) {
    throw new CeleWalletError("NOT_FOUND", "Pending risk alert not found.", 404);
  }
  return { alertId: input.alertId, status: input.outcome };
}
