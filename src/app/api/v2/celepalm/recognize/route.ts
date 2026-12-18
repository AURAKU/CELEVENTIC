import { NextResponse } from "next/server";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../../../../packages/contracts/src/celepalm";
import { rateLimit } from "@/lib/rate-limit";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientKey(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/**
 * Guest palm recognition attempt.
 * Always refuses until a real matcher is configured.
 * Successful matches will redirect to the bound CeleYou short URL (/c/{token}).
 */
export async function POST(req: Request) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const limited = await rateLimit(`celepalm:recognize:${clientKey(req)}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json(
      { success: false, error: celepalmCopy("rateLimited", locale), code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const matcher = getCelePalmMatcher();
  const result = await matcher.match({ subjectId: "guest-session" });

  return NextResponse.json({
    success: true,
    data: {
      matched: result.matched,
      reason: result.reason,
      availability: CELEPALM_BIOMETRIC_MATCH_STATUS,
      redirectUrl: null as string | null,
      authorizesPayments: matcher.authorizesPayments,
      alternatives: {
        qrHint: celepalmCopy("qrHint", locale),
        nfcHint: celepalmCopy("nfcHint", locale),
        profileHint: celepalmCopy("profileHint", locale),
      },
    },
  });
}
