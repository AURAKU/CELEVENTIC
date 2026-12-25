import { decrypt, encrypt } from "@/lib/encryption";

const SENSITIVE_CONFIG_KEYS = new Set([
  "webhookSecret",
  "encryptedWebhookSecret",
  "authHeader",
  "secret",
  "apiKey",
  "token",
  "clientSecret",
  "password",
]);

export function isSensitiveConfigKey(key: string): boolean {
  if (SENSITIVE_CONFIG_KEYS.has(key)) return true;
  return /secret|token|password|api[_-]?key/i.test(key);
}

export function redactIntegrationConfig(config: Record<string, unknown>): {
  config: Record<string, unknown>;
  hasWebhookSecret: boolean;
} {
  const next: Record<string, unknown> = {};
  let hasWebhookSecret = false;

  for (const [key, value] of Object.entries(config)) {
    if (key === "encryptedWebhookSecret" && typeof value === "string" && value.trim()) {
      hasWebhookSecret = true;
      continue;
    }
    if (key === "webhookSecret" && typeof value === "string" && value.trim()) {
      hasWebhookSecret = true;
      continue;
    }
    if (isSensitiveConfigKey(key)) continue;
    next[key] = value;
  }

  return { config: next, hasWebhookSecret };
}

export function readWebhookSecretFromConfig(
  config: Record<string, unknown> | null | undefined,
  enabled: boolean,
  envFallback?: string | null
): string | null {
  if (!enabled) return null;
  const cfg = config ?? {};
  const encrypted =
    typeof cfg.encryptedWebhookSecret === "string" ? cfg.encryptedWebhookSecret.trim() : "";
  if (encrypted) {
    try {
      const plain = decrypt(encrypted).trim();
      if (plain) return plain;
    } catch {
      // Fall through to legacy plaintext / env only while enabled.
    }
  }
  const legacy = typeof cfg.webhookSecret === "string" ? cfg.webhookSecret.trim() : "";
  if (legacy) return legacy;
  const env = envFallback?.trim();
  return env || null;
}

export function writeWebhookSecretToConfig(
  config: Record<string, unknown>,
  webhookSecret: string | undefined
): Record<string, unknown> {
  const next = { ...config };
  delete next.webhookSecret;
  if (webhookSecret === undefined) return next;
  const trimmed = webhookSecret.trim();
  if (!trimmed) {
    delete next.encryptedWebhookSecret;
    return next;
  }
  next.encryptedWebhookSecret = encrypt(trimmed);
  return next;
}
