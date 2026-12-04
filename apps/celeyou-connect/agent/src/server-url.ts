/**
 * Server URL policy for pairing the workstation.
 *
 * - Production/packaged builds: HTTPS only. No localhost, no private hosts, no credentials in the URL.
 * - Development builds (`allowInsecureLocalhost: true`): additionally allow plain HTTP to loopback hosts only
 *   (localhost, 127.0.0.1, ::1) so a developer can pair against a local Next.js dev server.
 *
 * Workstation secrets are sent as bearer tokens, so plain HTTP to any non-loopback host must never be accepted.
 */
export type ServerUrlPolicy = { allowInsecureLocalhost: boolean };

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function validateServerBaseUrl(raw: string, policy: ServerUrlPolicy): string {
  let u: URL;
  try {
    u = new URL(String(raw ?? "").trim());
  } catch {
    throw new Error("INVALID_SERVER_URL: enter a full URL such as https://www.celeventic.com");
  }
  if (u.username || u.password) {
    throw new Error("INVALID_SERVER_URL: credentials must not be embedded in the server URL.");
  }
  if (u.search || u.hash) {
    throw new Error("INVALID_SERVER_URL: the server URL must not contain a query string or fragment.");
  }
  const loopback = LOOPBACK_HOSTS.has(u.hostname.toLowerCase());
  if (u.protocol === "https:") {
    if (loopback && !policy.allowInsecureLocalhost) {
      throw new Error("INVALID_SERVER_URL: localhost servers are only allowed in development builds.");
    }
  } else if (u.protocol === "http:") {
    if (!(loopback && policy.allowInsecureLocalhost)) {
      throw new Error(
        loopback
          ? "INVALID_SERVER_URL: plain HTTP to localhost is only allowed in development builds."
          : "INVALID_SERVER_URL: HTTPS is required. Workstation credentials must never be sent over plain HTTP."
      );
    }
  } else {
    throw new Error("INVALID_SERVER_URL: only https:// URLs are accepted.");
  }
  // Normalise to origin + path without trailing slash.
  return (u.origin + u.pathname).replace(/\/+$/, "");
}
