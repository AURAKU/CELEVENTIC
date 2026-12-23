import { NextResponse } from "next/server";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import {
  finishPasskeyAuthentication,
  issuePasskeyLoginTicket,
} from "@/services/auth/webauthn.service";
import { webAuthnOriginFromRequest } from "@/lib/webauthn/request-origin";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

export async function POST(req: Request) {
  const origin = webAuthnOriginFromRequest(req);
  const limited = await rateLimitHighRisk(`webauthn:login-verify:${origin}`, 20, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many attempts" }, { status: limited.failClosed ? 503 : 429 });
  }
  const body = (await req.json().catch(() => null)) as {
    response?: AuthenticationResponseJSON;
    expectedChallenge?: string;
  } | null;
  if (!body?.response || !body.expectedChallenge) {
    return NextResponse.json({ error: "Passkey assertion required" }, { status: 400 });
  }
  try {
    const verified = await finishPasskeyAuthentication({
      origin,
      response: body.response,
      expectedChallenge: body.expectedChallenge,
      purpose: "login",
    });
    const ticket = await issuePasskeyLoginTicket(verified.userId);
    return NextResponse.json({ success: true, data: { ticket } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Passkey login failed" },
      { status: 400 }
    );
  }
}
