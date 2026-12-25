import type { ProviderCredentials } from "@/lib/integrations/integration-runtime";

/**
 * Admin REDIS enable/disable is authoritative.
 * Stored connection URL wins; environment REDIS_URL fills gaps only while enabled.
 */
export function redisUrlFromCredentials(
  creds: Pick<ProviderCredentials, "enabled" | "secret">
): string | null {
  if (!creds.enabled) return null;
  const url = creds.secret?.trim() ?? "";
  return url || null;
}
