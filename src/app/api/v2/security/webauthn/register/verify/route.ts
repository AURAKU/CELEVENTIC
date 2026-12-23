import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { finishPasskeyRegistration } from "@/services/auth/webauthn.service";
import { webAuthnOriginFromRequest } from "@/lib/webauthn/request-origin";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimitHighRisk(`webauthn:register-verify:${session.user.id}`, 10, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many attempts" }, { status: limited.failClosed ? 503 : 429 });
  }
  const body = (await req.json().catch(() => null)) as {
    response?: RegistrationResponseJSON;
    expectedChallenge?: string;
    nickname?: string;
  } | null;
  if (!body?.response || !body.expectedChallenge) {
    return NextResponse.json({ error: "Passkey registration response required" }, { status: 400 });
  }
  try {
    const data = await finishPasskeyRegistration({
      userId: session.user.id,
      origin: webAuthnOriginFromRequest(req),
      nickname: body.nickname,
      response: body.response,
      expectedChallenge: body.expectedChallenge,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Passkey registration failed" },
      { status: 400 }
    );
  }
}
