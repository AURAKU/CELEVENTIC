import { timingSafeEqual } from "node:crypto";

/**
 * Shared-secret webhook admission.
 * Unsigned callbacks are never accepted, even if the provider is enabled.
 * The secret is compared with timingSafeEqual on equal-length buffers.
 */
export function sharedSecretWebhookAllowed(
  enabled: boolean,
  configuredSecret: string | null | undefined,
  signature: string | null | undefined
): boolean {
  if (!enabled) return false;
  if (!configuredSecret || !signature) return false;
  const left = Buffer.from(configuredSecret);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
