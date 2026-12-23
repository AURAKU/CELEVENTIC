import { getWebAuthnRelyingParty } from "@/lib/webauthn/relying-party";

export function webAuthnOriginFromRequest(req: Request): string {
  const origin = req.headers.get("origin")?.trim();
  if (origin) return origin.replace(/\/$/, "");
  return getWebAuthnRelyingParty().origins[0] ?? "http://localhost:3000";
}
