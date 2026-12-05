import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { resolveWalletRecipient } from "@/services/celewallet/recipient-resolver.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Anti-enumeration rate limit
  const rl = await rateLimitHighRisk(`celewallet:recipient:${session.user.id}`, 25, 60);
  if (!rl.success) {
    return NextResponse.json(
      { error: rl.failClosed ? "Lookup service temporarily unavailable" : "Too many recipient lookups. Slow down." },
      { status: rl.failClosed ? 503 : 429 }
    );
  }

  const identifier = new URL(req.url).searchParams.get("identifier") ?? "";
  try {
    const recipient = await resolveWalletRecipient({
      callerUserId: session.user.id,
      identifier,
    });
    return NextResponse.json({ success: true, data: recipient });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
