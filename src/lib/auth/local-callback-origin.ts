/**
 * Production-checkpoint compatible redirect origin helper.
 * Base: 998b84157e11, which has DEFAULT_PRODUCTION_URL and isLocalHost,
 * and does not yet export CANONICAL_PUBLIC_HOST.
 */
import { DEFAULT_PRODUCTION_URL, isLocalHost } from "@/lib/app-url";

const CANONICAL_PUBLIC_HOST = "www.celeventic.com";
const CANONICAL_PUBLIC_ORIGIN = DEFAULT_PRODUCTION_URL;

function hostnameOfOrigin(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isLocalConfiguredOrigin(originOrUrl: string): boolean {
  return isLocalHost(hostnameOfOrigin(originOrUrl));
}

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
