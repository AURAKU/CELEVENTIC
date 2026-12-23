/**
 * Dedicated CelePalm terminal payment architecture.
 * Registration, device auth, challenges, receipts, and audit exist as software
 * lifecycle records. Biometric payment authorization stays DISABLED.
 */

export const CELEPALM_TERMINAL_PAYMENT_POLICY = {
  biometricPaymentAuthorizationEnabled: false,
  requiresDeviceRegistration: true,
  requiresDeviceAuthentication: true,
  requiresTransactionBoundChallenge: true,
  requiresLiveness: true,
  requiresCustomerConfirmation: true,
  requiresPinOrPasskeyUntilSeparatelyAccepted: true,
  rgbCameraEqualsPalmVein: false,
} as const;

export type CelePalmTerminalPaymentAttempt = {
  authorized: false;
  settled: false;
  biometricPaymentAuthorizationEnabled: false;
  reason: "BIOMETRIC_PAYMENT_AUTHORIZATION_DISABLED" | "MATCHER_NOT_CONFIGURED" | "LIVENESS_REQUIRED";
  alternativeAuthorization: readonly ["PIN", "PASSKEY"];
};

export function attemptCelePalmTerminalPaymentAuthorization(input: {
  matcherConfigured: boolean;
  livenessPassed: boolean;
}): CelePalmTerminalPaymentAttempt {
  if (!input.matcherConfigured) {
    return {
      authorized: false,
      settled: false,
      biometricPaymentAuthorizationEnabled: false,
      reason: "MATCHER_NOT_CONFIGURED",
      alternativeAuthorization: ["PIN", "PASSKEY"],
    };
  }
  if (!input.livenessPassed) {
    return {
      authorized: false,
      settled: false,
      biometricPaymentAuthorizationEnabled: false,
      reason: "LIVENESS_REQUIRED",
      alternativeAuthorization: ["PIN", "PASSKEY"],
    };
  }
  return {
    authorized: false,
    settled: false,
    biometricPaymentAuthorizationEnabled: false,
    reason: "BIOMETRIC_PAYMENT_AUTHORIZATION_DISABLED",
    alternativeAuthorization: ["PIN", "PASSKEY"],
  };
}
