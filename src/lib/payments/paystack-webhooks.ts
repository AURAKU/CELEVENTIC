import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/app-url";

/** Authoritative inbound handler. Paystack must POST here. */
export const PAYSTACK_INBOUND_WEBHOOK_PATH = "/api/payments/webhook";

/**
 * Compatibility alias for dashboards that were saved as /api/webhooks/paystack.
 * Implemented as a real POST handler, not an HTTP redirect.
 */
export const PAYSTACK_INBOUND_WEBHOOK_ALIAS_PATH = "/api/webhooks/paystack";

export function canonicalPaystackWebhookUrl(origin: string = CANONICAL_PUBLIC_ORIGIN): string {
  return `${origin.replace(/\/$/, "")}${PAYSTACK_INBOUND_WEBHOOK_PATH}`;
}

export function paystackWebhookAliasUrl(origin: string = CANONICAL_PUBLIC_ORIGIN): string {
  return `${origin.replace(/\/$/, "")}${PAYSTACK_INBOUND_WEBHOOK_ALIAS_PATH}`;
}

export function isCanonicalPaystackWebhookUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "www.celeventic.com" &&
      parsed.pathname === PAYSTACK_INBOUND_WEBHOOK_PATH &&
      parsed.search === ""
    );
  } catch {
    return false;
  }
}

export function describePaystackWebhookUrl(stored: string | null | undefined): {
  stored: string | null;
  canonical: string;
  alias: string;
  matchesCanonical: boolean;
  issue: string | null;
} {
  const canonical = canonicalPaystackWebhookUrl();
  const alias = paystackWebhookAliasUrl();
  const storedUrl = stored?.trim() || null;
  if (!storedUrl) {
    return {
      stored: null,
      canonical,
      alias,
      matchesCanonical: false,
      issue: "No webhook URL is stored. Paystack must POST to the canonical inbound path.",
    };
  }
  try {
    const parsed = new URL(storedUrl);
    if (parsed.protocol !== "https:") {
      return { stored: storedUrl, canonical, alias, matchesCanonical: false, issue: "Webhook URL must use HTTPS." };
    }
    if (parsed.hostname === "celeventic.com") {
      return {
        stored: storedUrl,
        canonical,
        alias,
        matchesCanonical: false,
        issue: "Apex celeventic.com can 301 to www and drop Paystack POST bodies. Use https://www.celeventic.com.",
      };
    }
    if (parsed.pathname === PAYSTACK_INBOUND_WEBHOOK_ALIAS_PATH) {
      return {
        stored: storedUrl,
        canonical,
        alias,
        matchesCanonical: parsed.hostname === "www.celeventic.com",
        issue:
          parsed.hostname === "www.celeventic.com"
            ? null
            : "Alias path is implemented, but the host must be https://www.celeventic.com.",
      };
    }
    if (parsed.pathname !== PAYSTACK_INBOUND_WEBHOOK_PATH) {
      return {
        stored: storedUrl,
        canonical,
        alias,
        matchesCanonical: false,
        issue: `Stored path ${parsed.pathname} is not the inbound handler ${PAYSTACK_INBOUND_WEBHOOK_PATH}.`,
      };
    }
    if (parsed.hostname !== "www.celeventic.com") {
      return {
        stored: storedUrl,
        canonical,
        alias,
        matchesCanonical: false,
        issue: "Inbound webhook host must be www.celeventic.com.",
      };
    }
    return { stored: storedUrl, canonical, alias, matchesCanonical: true, issue: null };
  } catch {
    return {
      stored: storedUrl,
      canonical,
      alias,
      matchesCanonical: false,
      issue: "Stored webhook URL is not a valid absolute URL.",
    };
  }
}
