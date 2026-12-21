/**
 * Public origin for customer-facing Celeventic links.
 *
 * Production accepts one origin: https://www.celeventic.com.
 * Request Host and X-Forwarded-Host are ignored unless that host is exactly
 * www.celeventic.com and the protocol is https. A missing or forged origin
 * becomes the canonical origin. It never becomes localhost.
 *
 * CELEVENTIC_DOMAINS recognizes hosts we have owned so old QR and NFC tokens
 * still parse. It is not an allowlist for new customer links.
 */

export const CANONICAL_PUBLIC_HOST = "www.celeventic.com";
export const CANONICAL_PUBLIC_ORIGIN = "https://www.celeventic.com";
export const DEFAULT_PRODUCTION_URL = CANONICAL_PUBLIC_ORIGIN;

/** Recognition only. Do not emit these hosts on customer links. */
export const CELEVENTIC_DOMAINS = [
  "celeventic.com",
  "www.celeventic.com",
  "celeventic.org",
  "www.celeventic.org",
  "celeventic.online",
  "www.celeventic.online",
] as const;

const MEDIA_CDN_HOST = "media.celeventic.com";

export function isCeleventicDomain(hostOrUrl: string): boolean {
  try {
    const hostname = hostnameOf(hostOrUrl);
    return CELEVENTIC_DOMAINS.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain.replace(/^www\./, "")}`)
    );
  } catch {
    return false;
  }
}

export function isMediaCdnHost(hostOrUrl: string): boolean {
  try {
    return hostnameOf(hostOrUrl) === MEDIA_CDN_HOST;
  } catch {
    return false;
  }
}

type ClassOptions = {
  nodeEnv?: string;
  paymentEnv?: string | null;
  appEnv?: string | null;
};

/** Integration / tailnet preview hosts (NODE_ENV may still be production). */
export const INTEGRATION_PREVIEW_APP_ENVS = ["preview", "integration", "staging"] as const;

export function normalizedAppEnv(extras?: Pick<ClassOptions, "appEnv">): string {
  return (extras?.appEnv ?? process.env.CELEVENTIC_APP_ENV ?? "").trim().toLowerCase();
}

export function isIntegrationPreviewClass(
  nodeEnv?: string,
  extras?: Omit<ClassOptions, "nodeEnv">
): boolean {
  const app = normalizedAppEnv(extras);
  return (INTEGRATION_PREVIEW_APP_ENVS as readonly string[]).includes(app);
}

function parseOrigin(value: string): URL | null {
  try {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
  } catch {
    return null;
  }
}

/** Configured preview origin from explicit env. Never inferred from a request Host. */
export function configuredPreviewOrigin(): string | null {
  const candidates = [
    process.env.CELEVENTIC_PREVIEW_ORIGIN,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
  ];
  for (const raw of candidates) {
    const trimmed = raw?.trim().replace(/\/$/, "") ?? "";
    if (trimmed && isApprovedPreviewOrigin(trimmed)) return trimmed;
  }
  return null;
}

/**
 * Tailscale tailnet HTTPS or explicit loopback — never arbitrary public hosts.
 * Used for CELEVENTIC_APP_ENV=preview|integration|staging canonical links.
 * A `.ts.net` suffix alone does not authorize a request Host.
 */
export function isApprovedPreviewOrigin(value: string): boolean {
  try {
    const parsed = parseOrigin(value);
    if (!parsed) return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.pathname && parsed.pathname !== "/") return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith(".ts.net") && host !== "ts.net" && parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function previewOriginMatchesConfigured(candidate: string, configured = configuredPreviewOrigin()): boolean {
  if (!configured) return false;
  const left = parseOrigin(candidate);
  const right = parseOrigin(configured);
  if (!left || !right) return false;
  return left.origin === right.origin;
}

function originFromRequestHost(host: string, protocol?: string | null): string | null {
  const trimmed = host.split(",")[0]?.trim();
  if (!trimmed) return null;
  const proto = (protocol?.split(",")[0]?.trim() || "https").replace(/:$/, "");
  if (proto !== "http" && proto !== "https") return null;
  const origin = `${proto}://${trimmed}`;
  return previewOriginMatchesConfigured(origin) ? normalizeUrl(origin) : null;
}

/**
 * Production is NODE_ENV=production, or an explicit production payment/app class
 * when the caller did not pin a non-production runtime.
 */
export function isProductionPublicClass(nodeEnv?: string, extras?: Omit<ClassOptions, "nodeEnv">): boolean {
  if (isIntegrationPreviewClass(nodeEnv, extras)) return false;
  if (configuredPreviewOrigin()) return false;
  const runtime = nodeEnv ?? process.env.NODE_ENV ?? "development";
  if (runtime === "production") return true;
  if (nodeEnv && nodeEnv !== "production") {
    return extras?.paymentEnv === "production" || extras?.appEnv === "production";
  }
  const payment = (extras?.paymentEnv ?? process.env.CELEVENTIC_PAYMENT_ENV ?? "").trim().toLowerCase();
  const app = normalizedAppEnv(extras);
  return payment === "production" || app === "production";
}

function hostnameOf(hostOrUrl: string): string {
  const hostname = hostOrUrl.includes("://")
    ? new URL(hostOrUrl).hostname
    : hostOrUrl.split("/")[0].split(":")[0];
  return hostname.replace(/^\[/, "").replace(/\]$/, "").toLowerCase();
}

function headerFirst(value?: string | null): string {
  return value?.split(",")[0]?.trim() ?? "";
}

function normalizeUrl(url: string): string {
  return url.replace(/\/$/, "");
}

export function isLocalHost(hostOrUrl: string): boolean {
  try {
    const hostname = hostnameOf(hostOrUrl);
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "0.0.0.0" ||
      hostname.endsWith(".local")
    );
  } catch {
    return true;
  }
}

/** Loopback, unspecified, link-local, and RFC1918 hosts. */
export function isPrivateNetworkHost(hostOrUrl: string): boolean {
  try {
    if (isLocalHost(hostOrUrl)) return true;
    const hostname = hostnameOf(hostOrUrl);
    if (hostname.startsWith("fe80:") || hostname.startsWith("fc") || hostname.startsWith("fd")) return true;
    const ipv4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!ipv4) return false;
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if ([a, b, Number(ipv4[3]), Number(ipv4[4])].some((part) => part > 255)) return false;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    return false;
  } catch {
    return true;
  }
}

export function isPreviewHost(hostOrUrl: string): boolean {
  try {
    const hostname = hostnameOf(hostOrUrl);
    return (
      hostname.endsWith(".vercel.app") ||
      hostname.endsWith(".netlify.app") ||
      hostname.includes("preview")
    );
  } catch {
    return true;
  }
}

/** Development and test may use http://localhost or http://127.0.0.1 with an explicit port. */
export function isDevLoopbackOrigin(value: string): boolean {
  try {
    const trimmed = value.trim();
    if (!trimmed) return false;
    const parsed = trimmed.includes("://") ? new URL(trimmed) : null;
    const hostname = parsed ? parsed.hostname.toLowerCase() : hostnameOf(trimmed);
    if (hostname !== "localhost" && hostname !== "127.0.0.1") return false;
    const port = parsed ? parsed.port : trimmed.match(/:(\d+)$/)?.[1] ?? "";
    if (!port) return false;
    if (parsed && parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (parsed?.username || parsed?.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function isCanonicalPublicOrigin(value: string): boolean {
  try {
    const parsed = value.includes("://") ? new URL(value) : new URL(`https://${value}`);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.toLowerCase() === CANONICAL_PUBLIC_HOST &&
      !parsed.port &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function devOriginFromHost(host: string): string | null {
  const hostname = hostnameOf(host);
  if (hostname !== "localhost" && hostname !== "127.0.0.1") return null;
  const port = host.match(/:(\d+)$/)?.[1];
  if (!port) return null;
  return `http://${hostname}:${port}`;
}

function requestIsCanonical(host: string, protocol: string): boolean {
  if (!host) return false;
  const proto = protocol.replace(/:$/, "").toLowerCase();
  return proto === "https" && hostnameOf(host) === CANONICAL_PUBLIC_HOST;
}

type ResolveOptions = ClassOptions & {
  envUrl?: string | null;
  host?: string | null;
  protocol?: string | null;
  vercelUrl?: string | null;
};

function classFromOptions(options: ResolveOptions): boolean {
  return isProductionPublicClass(options.nodeEnv, {
    paymentEnv: options.paymentEnv,
    appEnv: options.appEnv,
  });
}

/**
 * Public app origin for absolute customer links.
 * Production always returns https://www.celeventic.com.
 * Development and test return http://localhost or http://127.0.0.1 with a port.
 * Forged hosts are never returned.
 */
export function resolveAppUrl(options: ResolveOptions = {}): string {
  if (classFromOptions(options)) {
    const host = headerFirst(options.host);
    const protocol = headerFirst(options.protocol);
    if (requestIsCanonical(host, protocol)) return CANONICAL_PUBLIC_ORIGIN;
    const envUrl = (options.envUrl ?? process.env.NEXT_PUBLIC_APP_URL)?.trim() ?? "";
    if (envUrl && isCanonicalPublicOrigin(envUrl)) return CANONICAL_PUBLIC_ORIGIN;
    return CANONICAL_PUBLIC_ORIGIN;
  }

  const host = headerFirst(options.host);
  const protocol = headerFirst(options.protocol);
  const envUrl = (options.envUrl ?? configuredPreviewOrigin() ?? process.env.NEXT_PUBLIC_APP_URL)?.trim() ?? "";

  if (envUrl && isApprovedPreviewOrigin(envUrl)) {
    const fromRequest = host ? originFromRequestHost(host, protocol) : null;
    if (fromRequest && previewOriginMatchesConfigured(fromRequest, envUrl)) return fromRequest;
    return normalizeUrl(envUrl);
  }

  const fromHost = host ? devOriginFromHost(host) : null;
  if (fromHost) return fromHost;

  if (envUrl && isDevLoopbackOrigin(envUrl)) return normalizeUrl(envUrl);
  if (envUrl && isCanonicalPublicOrigin(envUrl)) return CANONICAL_PUBLIC_ORIGIN;
  return "http://localhost:3000";
}

/** Sync resolver for services and API routes (no request headers). */
export function getAppUrlFromEnv(): string {
  return resolveAppUrl();
}

/** Server resolver. Forged forwarded hosts do not become the public origin. */
export async function getServerAppUrl(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    return resolveAppUrl({
      host: h.get("x-forwarded-host") ?? h.get("host"),
      protocol: h.get("x-forwarded-proto") ?? "",
    });
  } catch {
    return getAppUrlFromEnv();
  }
}

/**
 * Browser origin for absolute share, QR, and profile links.
 * Production ignores window.location when it is apex, preview, or localhost.
 */
export function customerShareOrigin(browserOrigin?: string | null): string {
  if (isProductionPublicClass()) return CANONICAL_PUBLIC_ORIGIN;
  const configured = getAppUrlFromEnv();
  if (isApprovedPreviewOrigin(configured)) return normalizeUrl(configured);
  const candidate = browserOrigin?.trim() ?? "";
  if (candidate && isDevLoopbackOrigin(candidate)) return normalizeUrl(candidate);
  if (candidate && previewOriginMatchesConfigured(candidate, configured)) return normalizeUrl(configured);
  return configured;
}

/** Client resolver. Same pin as customer share links. */
export function getClientAppUrl(): string {
  const browser = typeof window !== "undefined" ? window.location.origin : null;
  return customerShareOrigin(browser);
}

/**
 * Origin encoded into CeleYou QR, NFC, share links, and vCards.
 * Recipients scan these in the real world, so the origin is always canonical.
 */
export function celeYouProductionOrigin(candidate?: string | null): string {
  if (isProductionPublicClass()) return CANONICAL_PUBLIC_ORIGIN;
  const configured = getAppUrlFromEnv();
  if (isApprovedPreviewOrigin(configured)) return normalizeUrl(configured);
  const c = candidate?.trim() ?? "";
  if (c && previewOriginMatchesConfigured(c, configured)) return normalizeUrl(configured);
  return CANONICAL_PUBLIC_ORIGIN;
}

export function getCeleYouShareOrigin(): string {
  return celeYouProductionOrigin();
}

/** Prefer an approved live request host. Rewrite unsafe hosts onto the canonical domain. */
export function celeYouGuestOrigin(candidate?: string | null): string {
  return celeYouProductionOrigin(candidate);
}

/** Guest QR and NFC origins. HTTPS www.celeventic.com only. */
export function isApprovedCeleYouShareOrigin(value: string): boolean {
  return isCanonicalPublicOrigin(value);
}

/**
 * Null when this absolute URL may be sent to an email recipient or a payment provider.
 * A stored callback on any other host is refused. It is not rewritten.
 */
export function refusalForOutboundCustomerUrl(url: string, nodeEnv?: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "Refusing to open checkout because the return URL is not absolute.";
  }
  if (parsed.username || parsed.password) {
    return "Refusing to open checkout because the return URL is not the canonical Celeventic origin.";
  }
  if (isProductionPublicClass(nodeEnv)) {
    if (parsed.origin !== CANONICAL_PUBLIC_ORIGIN) {
      return "Refusing to open checkout because the return URL is not the canonical Celeventic origin.";
    }
    return null;
  }
  if (
    parsed.origin === CANONICAL_PUBLIC_ORIGIN ||
    isDevLoopbackOrigin(parsed.origin) ||
    previewOriginMatchesConfigured(parsed.origin)
  ) {
    return null;
  }
  return "Refusing to open checkout because the return URL is not an approved Celeventic origin.";
}

/**
 * Move a Celeventic-owned app URL onto https://www.celeventic.com.
 * Path, query, and hash stay. Media CDN and third-party hosts are unchanged.
 * Returns null when the URL is not one of our app hosts.
 */
export function pinOwnedCustomerUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (isMediaCdnHost(parsed.hostname)) return url;
  if (!isCeleventicDomain(parsed.hostname)) return null;
  return `${CANONICAL_PUBLIC_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Absolute redirect target for /uploads when the forwarded host is exactly
 * https://www.celeventic.com. Otherwise the caller should use a relative Location.
 */
export function absoluteUploadRedirectOrigin(options: {
  host?: string | null;
  protocol?: string | null;
  nodeEnv?: string;
} = {}): string | null {
  if (!isProductionPublicClass(options.nodeEnv)) return null;
  const host = headerFirst(options.host);
  const protocol = headerFirst(options.protocol);
  if (requestIsCanonical(host, protocol)) return CANONICAL_PUBLIC_ORIGIN;
  return null;
}

/** Rewrite stored share links that use a loopback, private, preview, or non-canonical Celeventic host. */
export function sanitizePublicUrl(url: string, baseUrl?: string): string {
  const base = normalizeUrl(baseUrl ?? getAppUrlFromEnv());
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("not an http(s) URL");
    }
    if (isMediaCdnHost(parsed.hostname)) return url;
    if (isPreviewHost(parsed.hostname)) {
      return `${CANONICAL_PUBLIC_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    const pinned = pinOwnedCustomerUrl(url);
    if (pinned && pinned !== url) return pinned;
    if (isCanonicalPublicOrigin(parsed.origin) && !parsed.username && !parsed.password) return url;
    if (isPrivateNetworkHost(parsed.hostname) || isLocalHost(parsed.hostname)) {
      return `${base}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return url;
  } catch {
    if (/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(url)) {
      return url.replace(/(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?/gi, base);
    }
    return url;
  }
}
