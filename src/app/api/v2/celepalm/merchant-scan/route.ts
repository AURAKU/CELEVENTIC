import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { attemptCelePalmMerchantAssistedScan } from "@/lib/celepalm/merchant-scan";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Merchant palm scan cannot debit. Customer authorization remains required. */
export async function POST(req: Request) {
  const session = await getSession();
  const limited = await rateLimit(`celepalm:merchant-scan:${session?.user?.id ?? "anon"}`, 10, 60, {
    riskTier: "high_risk",
  });
  if (!limited.success) {
    return NextResponse.json({ success: false, error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const result = await attemptCelePalmMerchantAssistedScan({
    merchantSignedIn: Boolean(session?.user?.id),
    body,
  });
  return NextResponse.json({ success: true, data: result });
}
