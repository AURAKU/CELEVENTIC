/**
 * Resolve the Resend `from` address from Admin → Integrations.
 * Quick-connect historically stored a from-domain note in publicKey; send path
 * reads config.fromEmail. Keep both in sync without exposing secrets.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
const NAMED_FROM_RE = /^[^<>]+<\s*([^\s@]+@[^\s@]+\.[^\s@]+)\s*>$/;

export function looksLikeResendFromValue(value: string | null | undefined): boolean {
  const raw = value?.trim() ?? "";
  if (!raw) return false;
  if (EMAIL_RE.test(raw) || NAMED_FROM_RE.test(raw)) return true;
  return DOMAIN_RE.test(raw.replace(/^@/, ""));
}

export function normalizeResendFromAddress(value: string | null | undefined): string | null {
  const raw = value?.trim() ?? "";
  if (!raw) return null;
  if (NAMED_FROM_RE.test(raw) || EMAIL_RE.test(raw)) return raw;
  const domain = raw.replace(/^@/, "").toLowerCase();
  if (DOMAIN_RE.test(domain)) return `Celeventic <noreply@${domain}>`;
  return null;
}

export function resolveResendFromAddress(input: {
  publicKey?: string | null;
  configFrom?: unknown;
  envFrom?: string | null;
  fallback?: string;
}): string {
  const fromConfig =
    typeof input.configFrom === "string" ? normalizeResendFromAddress(input.configFrom) : null;
  if (fromConfig) return fromConfig;

  const fromPublic = looksLikeResendFromValue(input.publicKey)
    ? normalizeResendFromAddress(input.publicKey)
    : null;
  if (fromPublic) return fromPublic;

  const fromEnv = normalizeResendFromAddress(input.envFrom);
  if (fromEnv) return fromEnv;

  return input.fallback ?? "Celeventic <noreply@celeventic.com>";
}

export function mergeResendFromConfig(
  provider: string,
  publicKey: string | null | undefined,
  config: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (provider !== "RESEND") return config;
  const next = { ...(config ?? {}) };
  const candidate =
    (typeof next.fromEmail === "string" && next.fromEmail) ||
    (looksLikeResendFromValue(publicKey) ? publicKey : null);
  const normalized = normalizeResendFromAddress(candidate);
  if (normalized) next.fromEmail = normalized;
  return next;
}
