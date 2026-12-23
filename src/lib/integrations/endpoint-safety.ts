import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google.com",
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    if (n === null) return true;
    const ranges: Array<[number, number]> = [
      [ipv4ToInt("0.0.0.0")!, ipv4ToInt("0.255.255.255")!],
      [ipv4ToInt("10.0.0.0")!, ipv4ToInt("10.255.255.255")!],
      [ipv4ToInt("100.64.0.0")!, ipv4ToInt("100.127.255.255")!],
      [ipv4ToInt("127.0.0.0")!, ipv4ToInt("127.255.255.255")!],
      [ipv4ToInt("169.254.0.0")!, ipv4ToInt("169.254.255.255")!],
      [ipv4ToInt("172.16.0.0")!, ipv4ToInt("172.31.255.255")!],
      [ipv4ToInt("192.168.0.0")!, ipv4ToInt("192.168.255.255")!],
      [ipv4ToInt("198.18.0.0")!, ipv4ToInt("198.19.255.255")!],
      [ipv4ToInt("224.0.0.0")!, ipv4ToInt("255.255.255.255")!],
    ];
    return ranges.some(([start, end]) => n >= start && n <= end);
  }
  if (version === 6) {
    const normalized = ip.toLowerCase();
    return (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("::ffff:127.") ||
      normalized.startsWith("::ffff:10.") ||
      normalized.startsWith("::ffff:192.168.") ||
      normalized.startsWith("::ffff:169.254.")
    );
  }
  return true;
}

export function parseOutboundUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Endpoint must be a valid absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Endpoint must use http or https");
  }
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    throw new Error("Production endpoints must use https");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Endpoint URLs must not embed credentials");
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || BLOCKED_HOSTS.has(host) || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Endpoint host is not allowed");
  }
  if (isIP(host) && isPrivateOrReservedIp(host)) {
    throw new Error("Endpoint must not target a private or reserved address");
  }
  return parsed;
}

/**
 * Reject SSRF-prone admin-configured URLs before the server fetches them.
 * Resolves DNS and refuses private, loopback, link-local, and metadata targets.
 */
export async function assertSafeOutboundUrl(raw: string): Promise<URL> {
  const parsed = parseOutboundUrl(raw);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Endpoint must not target a private or reserved address");
    }
    return parsed;
  }

  let records: Array<{ address: string }>;
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("Endpoint host could not be resolved");
  }
  if (!records.length) {
    throw new Error("Endpoint host could not be resolved");
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Endpoint resolves to a private or reserved address");
    }
  }
  return parsed;
}
