import { NextResponse } from "next/server";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { beginPasskeyAuthentication } from "@/services/auth/webauthn.service";
import { webAuthnOriginFromRequest } from "@/lib/webauthn/request-origin";

export async function POST(req: Request) {
  const limited = await rateLimitHighRisk(`webauthn:login:${webAuthnOriginFromRequest(req)}`, 20, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many attempts" }, { status: limited.failClosed ? 503 : 429 });
  }
  try {
    const options = await beginPasskeyAuthentication({
      origin: webAuthnOriginFromRequest(req),
      purpose: "login",
    });
    return NextResponse.json({ success: true, data: options });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Passkey login unavailable" },
      { status: 400 }
    );
  }
}
