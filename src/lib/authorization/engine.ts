/**
 * Canonical step-up authorization.
 * Successful login is not payment authority. PIN and passkey assertions mint
 * the same transaction-bound CeleWallet token. Ledger execution stays in CeleWallet.
 */

import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";
import { finishPasskeyAuthentication } from "@/services/auth/webauthn.service";
import {
  authorizeTransactionWithPin,
  mintTransactionAuthorizationToken,
} from "@/services/celewallet/payment-auth.service";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

export async function authorizePaymentWithPin(input: {
  userId: string;
  pin: string;
  recipientUserId: string;
  amountMinor: bigint;
  currency: string;
  feeMinor?: bigint;
  paymentSource?: string;
  purpose?: "INTERNAL_TRANSFER" | "MERCHANT_PAYMENT" | "EXTERNAL_WITHDRAWAL";
}) {
  const purpose = input.purpose ?? "INTERNAL_TRANSFER";
  const detailsHash = hashTransactionAuthorizationDetails({
    payerUserId: input.userId,
    recipientUserId: input.recipientUserId,
    amountMinor: input.amountMinor.toString(),
    currency: input.currency,
    feeMinor: (input.feeMinor ?? BigInt(0)).toString(),
    paymentSource: input.paymentSource ?? "WALLET",
    action: purpose,
    purpose,
  });
  return authorizeTransactionWithPin({
    userId: input.userId,
    pin: input.pin,
    purpose,
    recipientUserId: input.recipientUserId,
    amountMinor: input.amountMinor,
    currency: input.currency,
    feeMinor: input.feeMinor,
    paymentSource: input.paymentSource,
    requestedAction: purpose,
    detailsHash,
  });
}

export async function authorizePaymentWithPasskey(input: {
  userId: string;
  origin: string;
  recipientUserId: string;
  amountMinor: bigint;
  currency: string;
  feeMinor?: bigint;
  paymentSource?: string;
  purpose?: "INTERNAL_TRANSFER" | "MERCHANT_PAYMENT" | "EXTERNAL_WITHDRAWAL";
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
}) {
  const purpose = input.purpose ?? "INTERNAL_TRANSFER";
  const detailsHash = hashTransactionAuthorizationDetails({
    payerUserId: input.userId,
    recipientUserId: input.recipientUserId,
    amountMinor: input.amountMinor.toString(),
    currency: input.currency,
    feeMinor: (input.feeMinor ?? BigInt(0)).toString(),
    paymentSource: input.paymentSource ?? "WALLET",
    action: purpose,
    purpose,
  });
  const { loadAuthorizationPolicy } = await import("@/lib/authorization/policy");
  const policy = await loadAuthorizationPolicy();
  if (policy.paymentStepUp !== "pin_or_passkey") {
    throw new Error("Payment authorization policy does not allow this step-up method.");
  }
  await finishPasskeyAuthentication({
    origin: input.origin,
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    purpose: "payment",
    expectedUserId: input.userId,
    bindingHash: detailsHash,
  });
  return mintTransactionAuthorizationToken({
    userId: input.userId,
    purpose,
    recipientUserId: input.recipientUserId,
    amountMinor: input.amountMinor,
    currency: input.currency,
    feeMinor: input.feeMinor,
    paymentSource: input.paymentSource,
    requestedAction: purpose,
    detailsHash,
  });
}
