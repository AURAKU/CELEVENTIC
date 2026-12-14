import { CANONICAL_PUBLIC_HOST, CANONICAL_PUBLIC_ORIGIN, isLocalHost } from "@/lib/app-url";

/**
 * True when the configured NextAuth / app origin is loopback.
 * Used so a production-mode lab preview (next start + NEXTAUTH_URL=localhost:3000)
 * can still honor an SSH-forwarded Host such as localhost:3030.
 * Public production (www.celeventic.com) never matches.
 */
export function isLocalConfiguredOrigin(originOrUrl: string): boolean {
  return isLocalHost(hostnameOfOrigin(originOrUrl));
}

/**
 * In local development — and in production-mode previews whose configured
 * baseUrl is itself loopback — NextAuth's canonical URL can name a different
 * port than the SSH-forwarded host the browser is using (e.g. :3000 vs :3030).
 * Public production keeps the configured base. A non-local Host is never trusted.
 */
export function localCallbackBase(input: {
  baseUrl: string;
  host: string | null;
  protocol: string | null;
  nodeEnv: string;
}): string {
  if (input.nodeEnv === "production" && !isLocalConfiguredOrigin(input.baseUrl)) {
    return input.baseUrl;
  }
  const host = input.host?.split(",")[0]?.trim();
  if (!host || !isLocalHost(host)) return input.baseUrl;
  const proto = (input.protocol?.split(",")[0]?.trim() || "http").replace(/:$/, "");
  if (proto !== "http" && proto !== "https") return input.baseUrl;
  return `${proto}://${host}`;
}

function hostnameOfOrigin(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Next's middleware URL rewrites 127.0.0.1 to localhost. A session cookie set on
 * the host the browser opened is then omitted, and the gate bounces back to login.
 * Development keeps the request host when it is loopback.
 *
 * Production behind nginx binds Next to 127.0.0.1, so nextOrigin becomes
 * https://localhost:<port>. Only the exact public Host (www.celeventic.com)
 * with https X-Forwarded-Proto may replace that loopback origin — never an
 * arbitrary forwarded host.
 */
export function localRedirectBase(input: {
  nextOrigin: string;
  host: string | null;
  forwardedHost: string | null;
  forwardedProto: string | null;
  nodeEnv: string;
}): string {
  if (input.nodeEnv === "production") {
    const nextHost = hostnameOfOrigin(input.nextOrigin);
    const fwdHost = (input.forwardedHost || "").split(",")[0]?.trim().split(":")[0]?.toLowerCase();
    const fwdProto = (input.forwardedProto || "").split(",")[0]?.trim().replace(/:$/, "");
    if (nextHost && isLocalHost(nextHost) && fwdHost === CANONICAL_PUBLIC_HOST && fwdProto === "https") {
      return CANONICAL_PUBLIC_ORIGIN;
    }
    // Production-mode lab preview bound to loopback: keep the browser's
    // SSH-forwarded Host (localhost:3030) so cookies and redirects stay on-port.
    // Never trust a non-local Host against a public nextOrigin.
    if (isLocalConfiguredOrigin(input.nextOrigin)) {
      const host = (input.host || input.forwardedHost || "").split(",")[0]?.trim();
      if (host && isLocalHost(host)) {
        const proto = (input.forwardedProto?.split(",")[0]?.trim() || "http").replace(/:$/, "");
        if (proto === "http" || proto === "https") return `${proto}://${host}`;
      }
    }
    return input.nextOrigin;
  }
  const host = (input.host || input.forwardedHost || "").split(",")[0]?.trim();
  if (!host || !isLocalHost(host)) return input.nextOrigin;
  const proto = (input.forwardedProto?.split(",")[0]?.trim() || "http").replace(/:$/, "");
  if (proto !== "http" && proto !== "https") return input.nextOrigin;
  return `${proto}://${host}`;
}

/** Same-origin callback only. Relative paths stay on the effective base. */
export function sameOriginCallback(url: string, baseUrl: string): string {
  if (url.startsWith("/") && !url.startsWith("//")) return `${baseUrl}${url}`;
  try {
    if (new URL(url).origin === baseUrl) return url;
  } catch {
    return baseUrl;
  }
  return baseUrl;
}
