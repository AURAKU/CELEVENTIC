import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { attemptCelePalmPaymentRecipientDiscovery } from "@/lib/celepalm/payment-journey";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Signed-in Scan Palm to Pay recipient discovery.
 * Never creates or executes a payment. Recipient palm recognition cannot debit.
 */
export async function POST(req: Request) {
  const session = await getSession();
  const limited = await rateLimit(`celepalm:pay-discover:${session?.user?.id ?? "anon"}`, 10, 60, {
    riskTier: "high_risk",
  });
  if (!limited.success) {
    return NextResponse.json({ success: false, error: "RATE_LIMITED", code: "RATE_LIMITED" }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const result = await attemptCelePalmPaymentRecipientDiscovery({
    signedIn: Boolean(session?.user?.id),
    body,
  });
  return NextResponse.json({
    success: true,
    data: result,
  });
}
