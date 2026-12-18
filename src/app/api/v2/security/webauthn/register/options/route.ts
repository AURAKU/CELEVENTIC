import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { beginPasskeyRegistration } from "@/services/auth/webauthn.service";
import { webAuthnOriginFromRequest } from "@/lib/webauthn/request-origin";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimitHighRisk(`webauthn:register:${session.user.id}`, 10, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many attempts" }, { status: limited.failClosed ? 503 : 429 });
  }
  try {
    const options = await beginPasskeyRegistration(session.user.id, webAuthnOriginFromRequest(req));
    return NextResponse.json({ success: true, data: options });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Passkey registration unavailable" },
      { status: 400 }
    );
  }
}
