import { NextResponse } from "next/server";
import { attemptCelePalmPublicDiscovery } from "@/lib/celepalm/discovery";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";
import { rateLimit } from "@/lib/rate-limit";
import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../../../../packages/contracts/src/celepalm";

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
 * Guest or signed-in public CeleYou discovery via CelePalm.
 * Always fails closed while matching is unconfigured. Never returns a profile.
 */
export async function POST(req: Request) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const limited = await rateLimit(`celepalm:discover:${clientKey(req)}`, 20, 60, {
    riskTier: "high_risk",
  });
  if (!limited.success) {
    return NextResponse.json(
      { success: false, error: celepalmCopy("rateLimited", locale), code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const assistedSubjectId =
    body && typeof body === "object" && typeof (body as { assistedSubjectId?: unknown }).assistedSubjectId === "string"
      ? (body as { assistedSubjectId: string }).assistedSubjectId
      : null;
  const result = await attemptCelePalmPublicDiscovery({
    body,
    assistedSubjectId,
    deviceSerial:
      body && typeof body === "object" && typeof (body as { deviceSerial?: unknown }).deviceSerial === "string"
        ? (body as { deviceSerial: string }).deviceSerial
        : null,
    challenge:
      body && typeof body === "object" && typeof (body as { challenge?: unknown }).challenge === "string"
        ? (body as { challenge: string }).challenge
        : null,
  });

  return NextResponse.json({
    success: true,
    data: {
      ...result,
      availability: CELEPALM_BIOMETRIC_MATCH_STATUS,
      alternatives: {
        qrHint: celepalmCopy("qrHint", locale),
        nfcHint: celepalmCopy("nfcHint", locale),
        profileHint: celepalmCopy("profileHint", locale),
      },
    },
  });
}
