import { isLocalHost } from "@/lib/app-url";

/**
 * In local development, NextAuth's canonical URL can name a different port
 * than the SSH-forwarded server the browser is actually using.
 * Production keeps the configured base. A non-local host is never trusted.
 */
export function localCallbackBase(input: {
  baseUrl: string;
  host: string | null;
  protocol: string | null;
  nodeEnv: string;
}): string {
  if (input.nodeEnv === "production") return input.baseUrl;
  const host = input.host?.split(",")[0]?.trim();
  if (!host || !isLocalHost(host)) return input.baseUrl;
  const proto = (input.protocol?.split(",")[0]?.trim() || "http").replace(/:$/, "");
  if (proto !== "http" && proto !== "https") return input.baseUrl;
  return `${proto}://${host}`;
}

/**
 * Next's middleware URL rewrites 127.0.0.1 to localhost. A session cookie set on
 * the host the browser opened is then omitted, and the gate bounces back to login.
 * Development keeps the request host when it is loopback. Production keeps Next's origin.
 */
export function localRedirectBase(input: {
  nextOrigin: string;
  host: string | null;
  forwardedHost: string | null;
  forwardedProto: string | null;
  nodeEnv: string;
}): string {
  if (input.nodeEnv === "production") return input.nextOrigin;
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
