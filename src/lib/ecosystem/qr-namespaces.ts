/**
 * Dedicated multi-purpose QR namespace specification for Celeventic & CelePay.
 *
 * SECURITY INVARIANTS:
 * 1. Every QR payload carries an explicit namespace/purpose.
 * 2. A public CeleYou profile QR or reusable Personal Receive QR MUST NEVER
 *    authorize a wallet debit.
 * 3. Payer-presented `dynamic_pay` codes use short-lived (<= 60s), single-use,
 *    high-entropy opaque session tokens validated server-side with explicit
 *    payer authorization.
 * 4. Scanned payloads are always treated as untrusted input.
 */

export type EcosystemQrNamespace =
  | "personal_receive"
  | "merchant_receive"
  | "dynamic_pay"
  | "fixed_request"
  | "invoice"
  | "event_contribution"
  | "group_contribution"
  | "refund_ref"
  | "celeyou_profile"
  | "event_admission"
  | "device_recovery";

export interface QrNamespacePolicy {
  namespace: EcosystemQrNamespace;
  uriPrefix: string;
  reusable: boolean;
  /** Only true for short-lived, single-use payer-presented session codes after step-up auth. */
  mayInitiateDebitSession: boolean;
  requiresConfirmationUi: boolean;
  maxTtlSeconds: number | null;
  description: string;
}

export const QR_NAMESPACE_POLICIES: Readonly<Record<EcosystemQrNamespace, QrNamespacePolicy>> = {
  personal_receive: {
    namespace: "personal_receive",
    uriPrefix: "cele://v1/pay-receive/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: null,
    description: "Reusable, revocable personal receive QR bound to immutable userId (never authorizes debits).",
  },
  merchant_receive: {
    namespace: "merchant_receive",
    uriPrefix: "cele://v1/merchant/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: null,
    description: "Reusable, revocable merchant collection QR bound to verified merchant & optional branch.",
  },
  dynamic_pay: {
    namespace: "dynamic_pay",
    uriPrefix: "cele://v1/pay-vendor/",
    reusable: false,
    mayInitiateDebitSession: true,
    requiresConfirmationUi: true,
    maxTtlSeconds: 60,
    description: "Short-lived, single-use, replay-resistant payer authorization token presented to a verified merchant.",
  },
  fixed_request: {
    namespace: "fixed_request",
    uriPrefix: "cele://v1/pay-fixed/",
    reusable: false,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: 86_400 * 30,
    description: "Fixed-amount payment request QR with server-validated minor-unit amount & expiry.",
  },
  invoice: {
    namespace: "invoice",
    uriPrefix: "cele://v1/pay-invoice/",
    reusable: false,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: 86_400 * 90,
    description: "Business invoice payment QR invalidated automatically upon settlement or void.",
  },
  event_contribution: {
    namespace: "event_contribution",
    uriPrefix: "cele://v1/event-contribute/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: null,
    description: "Event gift or contribution collection QR linked to an EventGiftCampaign.",
  },
  group_contribution: {
    namespace: "group_contribution",
    uriPrefix: "cele://v1/group-contribute/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: 86_400 * 60,
    description: "Shared group contribution pool QR.",
  },
  refund_ref: {
    namespace: "refund_ref",
    uriPrefix: "cele://v1/refund-ref/",
    reusable: false,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: true,
    maxTtlSeconds: 86_400 * 7,
    description: "Authoritative refund reference QR pointing to a posted transaction receipt.",
  },
  celeyou_profile: {
    namespace: "celeyou_profile",
    uriPrefix: "cele://v1/profile/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: false,
    maxTtlSeconds: null,
    description: "Public CeleYou digital identity share QR (/u/* or /c/*); strictly non-financial.",
  },
  event_admission: {
    namespace: "event_admission",
    uriPrefix: "cele://v1/ticket/",
    reusable: false,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: false,
    maxTtlSeconds: null,
    description: "Event admission / ticket verification QR (/qr/*).",
  },
  device_recovery: {
    namespace: "device_recovery",
    uriPrefix: "cele://v1/recovery/",
    reusable: true,
    mayInitiateDebitSession: false,
    requiresConfirmationUi: false,
    maxTtlSeconds: null,
    description: "Physical card / accessory recovery QR (/n/*); displays privacy-safe Lost Mode recovery only.",
  },
};

export type ParsedEcosystemQr =
  | {
      valid: true;
      namespace: EcosystemQrNamespace;
      token: string;
      policy: QrNamespacePolicy;
      sourceFormat: "cele_uri" | "https_url";
    }
  | {
      valid: false;
      reason: string;
    };

const TOKEN_RE = /^[A-Za-z0-9._-]{4,128}$/;

/** Opaque QR token: letters, numbers, `.`, `_`, `-`. Never a debit authority. */
export function isEcosystemQrToken(token: string): boolean {
  return TOKEN_RE.test(token) && !token.includes("..");
}

const HTTPS_PATH_MAP: ReadonlyArray<{ prefix: string; namespace: EcosystemQrNamespace }> = [
  { prefix: "/pay/r/", namespace: "personal_receive" },
  { prefix: "/pay/m/", namespace: "merchant_receive" },
  { prefix: "/pay/v/", namespace: "dynamic_pay" },
  { prefix: "/pay/f/", namespace: "fixed_request" },
  { prefix: "/pay/i/", namespace: "invoice" },
  { prefix: "/gift/", namespace: "event_contribution" },
  { prefix: "/c/", namespace: "celeyou_profile" },
  { prefix: "/u/", namespace: "celeyou_profile" },
  { prefix: "/qr/", namespace: "event_admission" },
  { prefix: "/n/", namespace: "device_recovery" },
];

const ALLOWED_HTTPS_HOSTS = new Set([
  "celeventic.com",
  "www.celeventic.com",
  "celeventic.org",
  "www.celeventic.org",
  "localhost",
  "127.0.0.1",
]);

/**
 * Parses and validates an untrusted scanned QR string against strict
 * Celeventic namespaces. Rejects unknown hosts, javascript:/data: URIs,
 * traversal tokens, and malformed payloads.
 */
export function parseEcosystemQrPayload(rawInput: string): ParsedEcosystemQr {
  const raw = rawInput.trim();
  if (!raw || raw.length > 512) {
    return { valid: false, reason: "Empty or oversized QR payload." };
  }

  const lower = raw.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("file:")) {
    return { valid: false, reason: "Disallowed URI scheme in QR payload." };
  }

  for (const policy of Object.values(QR_NAMESPACE_POLICIES)) {
    if (raw.startsWith(policy.uriPrefix)) {
      const token = raw.slice(policy.uriPrefix.length).split("?")[0] ?? "";
      if (!TOKEN_RE.test(token) || token.includes("..")) {
        return { valid: false, reason: "Malformed token in Celeventic QR URI." };
      }
      return {
        valid: true,
        namespace: policy.namespace,
        token,
        policy,
        sourceFormat: "cele_uri",
      };
    }
  }

  if (lower.startsWith("https://") || lower.startsWith("http://localhost") || lower.startsWith("http://127.0.0.1")) {
    try {
      const parsed = new URL(raw);
      if (!ALLOWED_HTTPS_HOSTS.has(parsed.hostname.toLowerCase())) {
        return { valid: false, reason: "Unrecognized external domain — refusing automatic routing." };
      }
      for (const mapping of HTTPS_PATH_MAP) {
        if (parsed.pathname.startsWith(mapping.prefix)) {
          const token = parsed.pathname.slice(mapping.prefix.length).replace(/\/+$/, "");
          if (!TOKEN_RE.test(token) || token.includes("..")) {
            return { valid: false, reason: "Malformed token in Celeventic URL." };
          }
          return {
            valid: true,
            namespace: mapping.namespace,
            token,
            policy: QR_NAMESPACE_POLICIES[mapping.namespace],
            sourceFormat: "https_url",
          };
        }
      }
      return { valid: false, reason: "Unsupported Celeventic QR route." };
    } catch {
      return { valid: false, reason: "Invalid URL in QR payload." };
    }
  }

  return { valid: false, reason: "Unrecognized QR format." };
}

/**
 * Hard safety check: verifies whether a parsed QR namespace is permitted to
 * initiate a payer-presented debit authorization session.
 */
export function qrNamespaceMayAuthorizeDebit(namespace: EcosystemQrNamespace): boolean {
  return QR_NAMESPACE_POLICIES[namespace].mayInitiateDebitSession;
}
