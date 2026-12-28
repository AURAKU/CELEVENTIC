import { NextResponse } from "next/server";
import { guestSharePreview } from "@/lib/celepalm/share-session";
import { getCelePalmShareSessionStore } from "@/lib/celepalm/share-session-store";
import { rateLimit } from "@/lib/rate-limit";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, context: { params: Promise<{ token: string }> }) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const { token } = await context.params;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const limited = await rateLimit(`celepalm:share-join:${ip}`, 30, 60);
  if (!limited.success) {
    return NextResponse.json({ success: false, error: celepalmCopy("rateLimited", locale) }, { status: 429 });
  }
  const preview = guestSharePreview(getCelePalmShareSessionStore(), token);
  if (!preview) {
    return NextResponse.json({ success: false, error: "SESSION_NOT_FOUND", matchingReady: false }, { status: 404 });
  }
  return NextResponse.json({
    success: true,
    data: {
      ...preview,
      matchingReady: false,
      authorizesPayments: false,
      rgbEqualsPalmVein: false,
      defaultCameraAppRecognizesCelePalm: false,
      alternatives: {
        qr: true,
        nfc: true,
        profileLink: true,
      },
    },
  });
}
