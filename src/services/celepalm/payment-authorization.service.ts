/**
 * CelePay-bound palm payment authorization architecture (gated off).
 * Reuses challenge binding; never debits CeleWallet without hardware assurance.
 */

import { assuranceAuthorizesPayments, CELEPALM_ASSURANCE_LEVELS } from "@/lib/celepalm/assurance";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import {
  consumePaymentChallenge,
  getCelePalmPaymentChallengeStore,
  issuePaymentChallenge,
} from "@/lib/celepalm/payment-challenge-store";
import { CELEPALM_TERMINAL_PAYMENT_POLICY } from "@/lib/celepalm/terminal-payment";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";

export async function createCelePayPalmPaymentChallenge(input: {
  userId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
}) {
  const challenge = issuePaymentChallenge({
    store: getCelePalmPaymentChallengeStore(),
    userId: input.userId,
    merchantRef: input.merchantRef,
    terminalId: input.terminalId,
    transactionRef: input.transactionRef,
    amountMinor: input.amountMinor,
    currency: input.currency,
    purpose: "CELEPAY_PALM_INTENT",
  });
  await recordCelePalmSecurityActivity({
    userId: input.userId,
    kind: "CHALLENGE_ISSUED",
    detail: `payment:${challenge.id}`,
    notify: false,
  });
  return {
    challengeId: challenge.id,
    expiresAt: challenge.expiresAt,
    bindingHash: challenge.bindingHash,
    biometricPaymentAuthorizationEnabled: CELEPALM_TERMINAL_PAYMENT_POLICY.biometricPaymentAuthorizationEnabled,
    authorizesPayments: false as const,
    requiredAssurance: CELEPALM_ASSURANCE_LEVELS.HARDWARE_VALIDATED,
  };
}

export async function attemptCelePayPalmAuthorization(input: {
  userId: string;
  challengeId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
  explicitIntentConfirmed: boolean;
  hardwareAssurance?: string;
}) {
  const consumed = consumePaymentChallenge({
    store: getCelePalmPaymentChallengeStore(),
    challengeId: input.challengeId,
    userId: input.userId,
    merchantRef: input.merchantRef,
    terminalId: input.terminalId,
    transactionRef: input.transactionRef,
    amountMinor: input.amountMinor,
    currency: input.currency,
  });
  if (!consumed.ok) {
    return {
      authorized: false as const,
      settled: false as const,
      reason: consumed.reason,
      authorizesPayments: false as const,
      walletMutated: false as const,
    };
  }

  if (!input.explicitIntentConfirmed) {
    return {
      authorized: false as const,
      settled: false as const,
      reason: "EXPLICIT_INTENT_REQUIRED",
      authorizesPayments: false as const,
      walletMutated: false as const,
    };
  }

  const matcher = getCelePalmMatcher();
  const level = input.hardwareAssurance ?? CELEPALM_ASSURANCE_LEVELS.VISIBLE_PALM_LOW;
  if (!assuranceAuthorizesPayments(level as typeof CELEPALM_ASSURANCE_LEVELS.HARDWARE_VALIDATED)) {
    return {
      authorized: false as const,
      settled: false as const,
      reason: CELEPALM_TERMINAL_PAYMENT_POLICY.biometricPaymentAuthorizationEnabled
        ? "INSUFFICIENT_ASSURANCE"
        : "BIOMETRIC_PAYMENT_AUTHORIZATION_DISABLED",
      authorizesPayments: false as const,
      walletMutated: false as const,
      alternativeAuthorization: ["PIN", "PASSKEY"] as const,
      matcherConfigured: matcher.recognizes,
    };
  }

  return {
    authorized: false as const,
    settled: false as const,
    reason: "BIOMETRIC_PAYMENT_AUTHORIZATION_DISABLED",
    authorizesPayments: false as const,
    walletMutated: false as const,
  };
}