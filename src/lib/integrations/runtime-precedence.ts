export interface RuntimeCredentialRow {
  isEnabled: boolean;
  secret: string | null;
  publicKey: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
}

export interface RuntimeEnvFallback {
  configured: boolean;
  secret: string | null;
  publicKey: string | null;
}

export interface ResolvedRuntimeCredentials {
  enabled: boolean;
  secret: string | null;
  publicKey: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
  source: "admin" | "environment" | "none";
}

/**
 * Authoritative runtime resolution.
 *
 * 1. If an Admin `api_settings` row exists, its enable flag wins.
 *    Environment variables must not silently re-enable a disabled provider.
 * 2. When the row is enabled, the stored secret wins; env fills gaps only.
 * 3. When no row exists, environment bootstrap remains available so existing
 *    deployments keep working until Admin seeds the catalog.
 */
export function resolveRuntimeCredentials(
  row: RuntimeCredentialRow | null,
  env: RuntimeEnvFallback
): ResolvedRuntimeCredentials {
  if (!row) {
    return {
      enabled: env.configured,
      secret: env.secret,
      publicKey: env.publicKey,
      webhookUrl: null,
      config: {},
      source: env.configured ? "environment" : "none",
    };
  }

  if (!row.isEnabled) {
    return {
      enabled: false,
      secret: null,
      publicKey: row.publicKey,
      webhookUrl: row.webhookUrl,
      config: row.config,
      source: "admin",
    };
  }

  return {
    enabled: true,
    secret: row.secret?.trim() || env.secret,
    publicKey: row.publicKey?.trim() || env.publicKey,
    webhookUrl: row.webhookUrl,
    config: row.config,
    source: "admin",
  };
}
