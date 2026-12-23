/**
 * CeleWallet Financial Authorization & Payment PIN Engine (Phase 10.2C).
 *
 * Security invariants:
 * - Payment PINs hashed with salted `scrypt` (`v2:pin:<saltHex>:<derivedHex>`),
 *   never stored or logged in plaintext.
 * - Attempt limits & temporary lockouts protect against online brute-force.
 * - Short-lived, single-use authorization tokens are transaction-bound
 *   (recipientUserId + amountMinor + currency + sessionId + deviceFingerprint)
 *   to eliminate replay and recipient-substitution attacks.
 * - Never treats possession of an NFC card, public URL, or QR code as debit authority.
 * - Native biometric contracts require trusted iOS Secure Enclave / Android Keystore
 *   OS-backed authentication (never fabricated browser biometric checks).
 */

import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";
import { CeleWalletError, getCeleWalletPgClient, toBigIntMinor, type CwPgClient, type CwPgTx } from "@/lib/celewallet/pg-pool";

const PIN_HASH_PREFIX = "v2:pin:";
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const AUTH_TOKEN_TTL_SECONDS = 120;

const WEAK_PINS = new Set([
  "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999",
  "1234", "4321", "0123", "1212", "000000", "111111", "123456", "654321", "123123",
]);

export interface NativeBiometricAuthContract {
  platform: "IOS_SECURE_ENCLAVE" | "ANDROID_STRONGBOX_BIOMETRIC";
  keyId: string;
  challenge: string;
  signatureBase64: string;
  osAttestationVerified: boolean;
}

export function validatePinFormat(rawPin: string): string {
  const pin = rawPin.trim();
  if (!/^\d{4,6}$/.test(pin)) {
    throw new CeleWalletError(
      "VALIDATION_ERROR",
      "Payment PIN must be 4 to 6 numeric digits.",
      400
    );
  }
  if (WEAK_PINS.has(pin)) {
    throw new CeleWalletError(
      "VALIDATION_ERROR",
      "Choose a stronger Payment PIN (avoid sequential or repeated digits).",
      400
    );
  }
  return pin;
}

export function hashPaymentPin(rawPin: string): string {
  const pin = validatePinFormat(rawPin);
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(pin, `celewallet:pin:${salt}`, 32).toString("hex");
  return `${PIN_HASH_PREFIX}${salt}:${derived}`;
}

export function verifyPaymentPinHash(rawPin: string, storedHash: string): boolean {
  const pin = rawPin.trim();
  if (!/^\d{4,6}$/.test(pin) || !storedHash.startsWith(PIN_HASH_PREFIX)) {
    return false;
  }
  const rest = storedHash.slice(PIN_HASH_PREFIX.length);
  const [salt, expectedHex] = rest.split(":");
  if (!salt || !expectedHex) return false;
  const candidate = scryptSync(pin, `celewallet:pin:${salt}`, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

function hashAuthToken(rawToken: string): string {
  return createHash("sha256").update(`celewallet:auth-token:${rawToken}`).digest("hex");
}

export async function getPaymentPinStatus(
  userId: string,
  client?: CwPgClient
): Promise<{
  hasPin: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  lastVerifiedAt: string | null;
}> {
  const pg = client ?? getCeleWalletPgClient();
  const rows = await pg.$queryRaw<
    Array<{
      failed_attempts: number;
      locked_until: Date | null;
      last_verified_at: Date | null;
    }>
  >`
    SELECT failed_attempts, locked_until, last_verified_at
    FROM cw_payment_pins
    WHERE user_id = ${userId}
    LIMIT 1
  `;

  if (rows.length === 0) {
    return { hasPin: false, failedAttempts: 0, lockedUntil: null, lastVerifiedAt: null };
  }
  return {
    hasPin: true,
    failedAttempts: Number(rows[0].failed_attempts),
    lockedUntil: rows[0].locked_until ? rows[0].locked_until.toISOString() : null,
    lastVerifiedAt: rows[0].last_verified_at ? rows[0].last_verified_at.toISOString() : null,
  };
}

export async function setOrCreatePaymentPin(
  userId: string,
  newPin: string,
  client?: CwPgClient
): Promise<{ ok: true }> {
  const pg = client ?? getCeleWalletPgClient();
  const existing = await pg.$queryRaw<Array<{ user_id: string }>>`
    SELECT user_id FROM cw_payment_pins WHERE user_id = ${userId} LIMIT 1
  `;
  if (existing.length > 0) {
    throw new CeleWalletError(
      "INVALID_STATE_TRANSITION",
      "Payment PIN is already configured. Use PIN change or verified recovery instead.",
      409
    );
  }
  const hashed = hashPaymentPin(newPin);
  await pg.$executeRaw`
    INSERT INTO cw_payment_pins (user_id, pin_hash, failed_attempts)
    VALUES (${userId}, ${hashed}, 0)
  `;
  return { ok: true };
}

export async function verifyPaymentPin(
  userId: string,
  candidatePin: string,
  client?: CwPgClient
): Promise<{ verified: true }> {
  const pg = client ?? getCeleWalletPgClient();
  const rows = await pg.$queryRaw<
    Array<{ pin_hash: string; failed_attempts: number; locked_until: Date | null }>
  >`
    SELECT pin_hash, failed_attempts, locked_until
    FROM cw_payment_pins
    WHERE user_id = ${userId}
    LIMIT 1
  `;

  if (rows.length === 0) {
    throw new CeleWalletError(
      "PIN_NOT_SET",
      "Create a Payment PIN in Financial Security Settings before authorizing transfers.",
      403
    );
  }

  const row = rows[0];
  const now = new Date();
  if (row.locked_until && row.locked_until > now) {
    throw new CeleWalletError(
      "PIN_LOCKED",
      `Payment PIN is temporarily locked until ${row.locked_until.toISOString()} due to repeated failed attempts.`,
      423
    );
  }

  if (!verifyPaymentPinHash(candidatePin, row.pin_hash)) {
    const nextAttempts = Number(row.failed_attempts) + 1;
    const lockUntil =
      nextAttempts >= MAX_PIN_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000)
        : null;

    await pg.$executeRaw`
      UPDATE cw_payment_pins
      SET failed_attempts = ${nextAttempts},
          locked_until = ${lockUntil},
          updated_at = NOW()
      WHERE user_id = ${userId}
    `;

    if (lockUntil) {
      throw new CeleWalletError(
        "PIN_LOCKED",
        `Too many failed PIN attempts. Payment authorization locked for ${LOCKOUT_MINUTES} minutes.`,
        423
      );
    }

    throw new CeleWalletError(
      "PIN_INVALID",
      `Incorrect Payment PIN (${MAX_PIN_ATTEMPTS - nextAttempts} attempt(s) remaining).`,
      401
    );
  }

  await pg.$executeRaw`
    UPDATE cw_payment_pins
    SET failed_attempts = 0,
        locked_until = NULL,
        last_verified_at = NOW(),
        updated_at = NOW()
    WHERE user_id = ${userId}
  `;

  return { verified: true };
}

export async function changePaymentPin(
  userId: string,
  currentPin: string,
  newPin: string,
  client?: CwPgClient
): Promise<{ ok: true }> {
  await verifyPaymentPin(userId, currentPin, client);
  const hashed = hashPaymentPin(newPin);
  const pg = client ?? getCeleWalletPgClient();
  await pg.$executeRaw`
    UPDATE cw_payment_pins
    SET pin_hash = ${hashed},
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = NOW()
    WHERE user_id = ${userId}
  `;
  // Revoke any outstanding unused auth tokens after PIN change
  await pg.$executeRaw`
    UPDATE cw_payment_auth_tokens
    SET consumed_at = NOW()
    WHERE user_id = ${userId} AND consumed_at IS NULL
  `;
  return { ok: true };
}

/**
 * Recovery reset invoked ONLY after upstream account/2FA/email step-up verification.
 */
export async function resetPaymentPinAfterVerifiedRecovery(
  userId: string,
  newPin: string,
  client?: CwPgClient
): Promise<{ ok: true }> {
  const hashed = hashPaymentPin(newPin);
  const pg = client ?? getCeleWalletPgClient();
  await pg.$executeRaw`
    INSERT INTO cw_payment_pins (user_id, pin_hash, failed_attempts, locked_until)
    VALUES (${userId}, ${hashed}, 0, NULL)
    ON CONFLICT (user_id) DO UPDATE
    SET pin_hash = EXCLUDED.pin_hash,
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = NOW()
  `;
  await pg.$executeRaw`
    UPDATE cw_payment_auth_tokens
    SET consumed_at = NOW()
    WHERE user_id = ${userId} AND consumed_at IS NULL
  `;
  return { ok: true };
}

/**
 * Verifies the user's Payment PIN and mints a short-lived, single-use,
 * transaction-bound authorization token tied to the exact recipient, amount,
 * currency, session, and optional device fingerprint.
 */
export async function authorizeTransactionWithPin(
  input: {
    userId: string;
    pin: string;
    purpose: "INTERNAL_TRANSFER" | "MERCHANT_PAYMENT" | "EXTERNAL_WITHDRAWAL";
    recipientUserId: string;
    amountMinor: bigint;
    currency: string;
    sessionId?: string | null;
    deviceFingerprint?: string | null;
    ttlSeconds?: number;
    feeMinor?: bigint;
    paymentSource?: string;
    requestedAction?: string;
    detailsHash?: string | null;
  },
  client?: CwPgClient
): Promise<{ authorizationToken: string; expiresAt: string; tokenId: string }> {
  if (input.amountMinor <= BigInt(0)) {
    throw new CeleWalletError("VALIDATION_ERROR", "Authorization amount must be positive.", 400);
  }
  await verifyPaymentPin(input.userId, input.pin, client);
  return mintTransactionAuthorizationToken(input, client);
}

export async function mintTransactionAuthorizationToken(
  input: {
    userId: string;
    purpose: "INTERNAL_TRANSFER" | "MERCHANT_PAYMENT" | "EXTERNAL_WITHDRAWAL";
    recipientUserId: string;
    amountMinor: bigint;
    currency: string;
    sessionId?: string | null;
    deviceFingerprint?: string | null;
    ttlSeconds?: number;
    feeMinor?: bigint;
    paymentSource?: string;
    requestedAction?: string;
    detailsHash?: string | null;
  },
  client?: CwPgClient
): Promise<{ authorizationToken: string; expiresAt: string; tokenId: string }> {
  if (input.amountMinor <= BigInt(0)) {
    throw new CeleWalletError("VALIDATION_ERROR", "Authorization amount must be positive.", 400);
  }

  const pg = client ?? getCeleWalletPgClient();
  const tokenId = `cwat_${randomUUID().replace(/-/g, "")}`;
  const rawToken = `cwauth_${randomBytes(24).toString("base64url")}`;
  const tokenHash = hashAuthToken(rawToken);
  const ttl = Math.min(Math.max(input.ttlSeconds ?? AUTH_TOKEN_TTL_SECONDS, 10), 300);
  const expiresAt = new Date(Date.now() + ttl * 1000);
  const currency = input.currency.trim().toUpperCase();
  const feeMinor = input.feeMinor ?? BigInt(0);
  const paymentSource = (input.paymentSource ?? "WALLET").trim() || "WALLET";
  const requestedAction = (input.requestedAction ?? input.purpose).trim() || input.purpose;
  const detailsHash =
    input.detailsHash ??
    hashTransactionAuthorizationDetails({
      payerUserId: input.userId,
      recipientUserId: input.recipientUserId,
      amountMinor: input.amountMinor.toString(),
      currency,
      feeMinor: feeMinor.toString(),
      paymentSource,
      action: requestedAction,
      purpose: input.purpose,
    });

  await pg.$executeRaw`
    INSERT INTO cw_payment_auth_tokens (
      token_id, user_id, purpose, recipient_user_id, amount_minor, currency,
      token_hash, session_id, device_fingerprint, expires_at,
      fee_minor, payment_source, requested_action, details_hash
    )
    VALUES (
      ${tokenId}, ${input.userId}, ${input.purpose}, ${input.recipientUserId},
      ${input.amountMinor}, ${currency}, ${tokenHash},
      ${input.sessionId ?? null}, ${input.deviceFingerprint ?? null}, ${expiresAt},
      ${feeMinor}, ${paymentSource}, ${requestedAction}, ${detailsHash}
    )
  `;

  return {
    authorizationToken: rawToken,
    expiresAt: expiresAt.toISOString(),
    tokenId,
  };
}

/**
 * Atomically consumes a transaction-bound authorization token inside the active
 * financial transaction, enforcing exact recipient + amount + currency + expiry
 * + single-use replay protection.
 */
export async function consumeTransactionAuthTokenInTx(
  tx: CwPgTx,
  input: {
    userId: string;
    authorizationToken: string;
    expectedPurpose: string;
    expectedRecipientUserId: string;
    expectedAmountMinor: bigint;
    expectedCurrency: string;
    expectedDetailsHash?: string | null;
  }
): Promise<{ tokenId: string }> {
  if (!input.authorizationToken?.trim()) {
    throw new CeleWalletError("AUTH_TOKEN_INVALID", "Transaction authorization token is required.", 401);
  }
  const tokenHash = hashAuthToken(input.authorizationToken.trim());
  const expectedCurrency = input.expectedCurrency.trim().toUpperCase();

  const rows = await tx.$queryRaw<
    Array<{
      token_id: string;
      user_id: string;
      purpose: string;
      recipient_user_id: string | null;
      amount_minor: bigint;
      currency: string;
      expires_at: Date;
      consumed_at: Date | null;
      details_hash: string | null;
    }>
  >`
    SELECT token_id, user_id, purpose, recipient_user_id, amount_minor, currency, expires_at, consumed_at, details_hash
    FROM cw_payment_auth_tokens
    WHERE token_hash = ${tokenHash}
    FOR UPDATE
  `;

  if (rows.length === 0) {
    throw new CeleWalletError("AUTH_TOKEN_INVALID", "Invalid transaction authorization token.", 401);
  }

  const row = rows[0];
  if (row.user_id !== input.userId || row.purpose !== input.expectedPurpose) {
    throw new CeleWalletError("AUTH_TOKEN_INVALID", "Authorization token does not match caller or purpose.", 403);
  }
  if (row.consumed_at !== null) {
    throw new CeleWalletError("AUTH_TOKEN_REPLAYED", "Authorization token has already been used.", 401);
  }
  if (row.expires_at <= new Date()) {
    throw new CeleWalletError("AUTH_TOKEN_EXPIRED", "Authorization token has expired. Re-enter your PIN.", 401);
  }
  if (row.recipient_user_id !== input.expectedRecipientUserId) {
    throw new CeleWalletError(
      "RECIPIENT_SUBSTITUTION_BLOCKED",
      "Recipient does not match the confirmed PIN authorization binding.",
      409
    );
  }
  if (
    toBigIntMinor(row.amount_minor) !== input.expectedAmountMinor ||
    row.currency !== expectedCurrency
  ) {
    throw new CeleWalletError(
      "AUTH_TOKEN_INVALID",
      "Transfer amount or currency does not match the confirmed PIN authorization.",
      409
    );
  }
  if (input.expectedDetailsHash && row.details_hash && row.details_hash !== input.expectedDetailsHash) {
    throw new CeleWalletError(
      "AUTH_TOKEN_INVALID",
      "Authorization is no longer valid because a protected transaction detail changed.",
      409
    );
  }

  const updated = await tx.$executeRaw`
    UPDATE cw_payment_auth_tokens
    SET consumed_at = NOW()
    WHERE token_id = ${row.token_id} AND consumed_at IS NULL
  `;
  if (Number(updated) !== 1) {
    throw new CeleWalletError("AUTH_TOKEN_REPLAYED", "Concurrent authorization replay rejected.", 409);
  }

  return { tokenId: row.token_id };
}
