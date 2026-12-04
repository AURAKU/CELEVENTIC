import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const FALLBACK_DEV_KEY = "celeventic-default-key-32chars!!";
const V2_PREFIX = "v2";
const BACKUP_HASH_PREFIX = "v2:bk:";

/**
 * Isolated cryptographic domains. Keys derived via HKDF-SHA256 ensure a key
 * derived for one service domain cannot decrypt ciphertext from another.
 */
export type EncryptionDomain =
  | "secrets"
  | "payouts"
  | "messaging"
  | "location"
  | "media"
  | "identity";

const VALID_DOMAINS: ReadonlySet<string> = new Set<EncryptionDomain>([
  "secrets",
  "payouts",
  "messaging",
  "location",
  "media",
  "identity",
]);

function resolveMasterMaterial(envVar: "ENCRYPTION_KEY" | "ENCRYPTION_KEY_PREVIOUS"): string | null {
  if (envVar === "ENCRYPTION_KEY_PREVIOUS") {
    const prev = process.env.ENCRYPTION_KEY_PREVIOUS?.trim();
    return prev || null;
  }

  const primary = process.env.ENCRYPTION_KEY?.trim();
  if (primary) return primary;

  // Backward-compatible fallback for existing deployments that only set NEXTAUTH_SECRET.
  // Domain-separated HKDF still isolates derived subkeys per domain.
  const nextAuthFallback = process.env.NEXTAUTH_SECRET?.trim();
  if (nextAuthFallback) return nextAuthFallback;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ENCRYPTION_KEY is required in production to encrypt sensitive records at rest."
    );
  }

  return FALLBACK_DEV_KEY;
}

export function activeEncryptionKeyVersion(): string {
  return process.env.ENCRYPTION_KEY_VERSION?.trim() || "k1";
}

function deriveDomainKey(masterSecret: string, domain: EncryptionDomain, keyVersion: string): Buffer {
  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      Buffer.from(masterSecret, "utf8"),
      Buffer.from(`celeventic:salt:${keyVersion}`, "utf8"),
      Buffer.from(`celeventic:domain:${domain}:aes-256-gcm`, "utf8"),
      32
    )
  );
}

function getLegacyV1Key(): Buffer {
  const master = resolveMasterMaterial("ENCRYPTION_KEY") ?? FALLBACK_DEV_KEY;
  return crypto.createHash("sha256").update(master).digest();
}

/**
 * Authenticated encryption (AES-256-GCM, 12-byte random nonce, HKDF domain key,
 * key-versioned envelope, AAD bound to version + domain).
 *
 * Envelope: `v2:<keyVersion>:<domain>:<iv12Hex>:<authTag16Hex>:<ciphertextHex>`
 */
export function encryptForDomain(domain: EncryptionDomain, plaintext: string): string {
  if (!VALID_DOMAINS.has(domain)) {
    throw new Error(`Unsupported encryption domain: ${domain}`);
  }
  const master = resolveMasterMaterial("ENCRYPTION_KEY");
  if (!master) {
    throw new Error("Encryption master key unavailable");
  }
  const keyVersion = activeEncryptionKeyVersion();
  const key = deriveDomainKey(master, domain, keyVersion);
  const iv = crypto.randomBytes(12);
  const aad = Buffer.from(`${V2_PREFIX}:${keyVersion}:${domain}`, "utf8");
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(aad);

  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${V2_PREFIX}:${keyVersion}:${domain}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

function tryDecryptV2(
  master: string,
  keyVersion: string,
  domain: EncryptionDomain,
  ivHex: string,
  authTagHex: string,
  ciphertextHex: string
): string {
  const key = deriveDomainKey(master, domain, keyVersion);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
  decipher.setAAD(Buffer.from(`${V2_PREFIX}:${keyVersion}:${domain}`, "utf8"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, "hex")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

/**
 * Decrypts a v2 domain-encrypted payload. Enforces domain binding (ciphertext
 * encrypted for one domain cannot be decrypted as another) and supports key
 * rotation via `ENCRYPTION_KEY_PREVIOUS`.
 */
export function decryptForDomain(domain: EncryptionDomain, payload: string): string {
  if (!VALID_DOMAINS.has(domain)) {
    throw new Error(`Unsupported encryption domain: ${domain}`);
  }
  const parts = payload.split(":");
  if (parts.length !== 6 || parts[0] !== V2_PREFIX) {
    throw new Error("Invalid domain-encrypted payload format");
  }
  const [, keyVersion, payloadDomain, ivHex, authTagHex, ciphertextHex] = parts;
  if (payloadDomain !== domain) {
    throw new Error(`Encryption domain mismatch: expected ${domain}`);
  }

  const primary = resolveMasterMaterial("ENCRYPTION_KEY");
  const previous = resolveMasterMaterial("ENCRYPTION_KEY_PREVIOUS");
  const candidates = [primary, previous].filter((k): k is string => Boolean(k));

  let lastError: unknown = null;
  for (const master of candidates) {
    try {
      return tryDecryptV2(master, keyVersion, domain, ivHex, authTagHex, ciphertextHex);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to decrypt domain payload");
}

/**
 * Encrypts general platform secrets (API keys, TOTP secrets) using the
 * `"secrets"` domain in v2 format.
 */
export function encrypt(text: string): string {
  return encryptForDomain("secrets", text);
}

/**
 * Decrypts either v2 `"secrets"` envelopes or legacy v1 (`iv16:tag:ciphertext`)
 * payloads so existing stored secrets continue working seamlessly.
 */
export function decrypt(encryptedText: string): string {
  if (encryptedText.startsWith(`${V2_PREFIX}:`)) {
    return decryptForDomain("secrets", encryptedText);
  }
  const [ivHex, authTagHex, encrypted] = encryptedText.split(":");
  if (!ivHex || !authTagHex || !encrypted) {
    throw new Error("Invalid encrypted secret format");
  }
  const decipher = crypto.createDecipheriv(ALGORITHM, getLegacyV1Key(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function hashSecret(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * Salted, constant-time verifiable hash for 2FA recovery backup codes.
 * Format: `v2:bk:<saltHex>:<digestHex>`
 */
export function hashBackupCode(code: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const digest = crypto.scryptSync(code.trim(), salt, 32).toString("hex");
  return `${BACKUP_HASH_PREFIX}${salt}:${digest}`;
}

export function isHashedBackupCode(stored: string): boolean {
  return stored.startsWith(BACKUP_HASH_PREFIX);
}

export function verifyBackupCode(code: string, stored: string): boolean {
  const candidate = code.trim();
  if (!candidate || !stored) return false;
  if (isHashedBackupCode(stored)) {
    const rest = stored.slice(BACKUP_HASH_PREFIX.length);
    const [salt, digestHex] = rest.split(":");
    if (!salt || !digestHex) return false;
    const derived = crypto.scryptSync(candidate, salt, 32);
    const expected = Buffer.from(digestHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Backward compatibility for legacy plaintext backup codes stored before Phase 1.
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(stored, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
