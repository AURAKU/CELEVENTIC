import { NextResponse } from "next/server";
import { z } from "zod";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";
import { findShareSessionByToken, getCelePalmShareSessionStore } from "@/lib/celepalm/share-session-store";
import { verifyGuestShareAttempt } from "@/lib/celepalm/share-session";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { getCelePalmChannelPreference } from "@/services/celepalm/channel-preference.service";
import { listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { rateLimit } from "@/lib/rate-limit";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  guestToken: z.string().min(16).max(80),
  captureAttempted: z.boolean(),
  deviceSupported: z.boolean().optional(),
  claimedHand: z.enum(["LEFT", "RIGHT", "UNKNOWN"]).optional(),
  quality: z
    .object({
      lightingOk: z.boolean(),
      sharpnessOk: z.boolean(),
      motionLow: z.boolean(),
      framingOk: z.boolean(),
    })
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const limited = await rateLimit(`celepalm:share-verify:${ip}`, 20, 60, { riskTier: "high_risk" });
  if (!limited.success) {
    return NextResponse.json(
      { success: false, error: celepalmCopy("rateLimited", locale), code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const claims = refuseCelePalmClientClaims(body);
  if (!claims.ok) {
    return NextResponse.json(
      {
        success: false,
        decision: "NO_VERIFIED_MATCH",
        publicUrl: null,
        authorizesPayments: false,
        error: claims.code,
      },
      { status: 400 }
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "INVALID_BODY", publicUrl: null }, { status: 400 });
  }

  const store = getCelePalmShareSessionStore();
  const record = findShareSessionByToken(store, parsed.data.guestToken);
  if (!record) {
    return NextResponse.json({
      success: true,
      data: {
        decision: "SESSION_EXPIRED",
        publicUrl: null,
        authorizesPayments: false,
        matchingReady: false,
      },
    });
  }

  const consentActive = Boolean(findActiveConsent(getCelePalmConsentStore(), record.ownerUserId));
  const channel = await getCelePalmChannelPreference(record.ownerUserId).catch(() => null);
  const cards = await listCelePalmCardStatus(record.ownerUserId);
  const card = cards.find((c) => c.cardId === record.cardId);
  const result = verifyGuestShareAttempt(store, {
    guestToken: parsed.data.guestToken,
    captureAttempted: parsed.data.captureAttempted,
    deviceSupported: parsed.data.deviceSupported !== false,
    quality: parsed.data.quality ?? null,
    claimedHand: parsed.data.claimedHand ?? "UNKNOWN",
    enrolledHand: null,
    presentationAttackSuspected: false,
    gates: {
      consentActive,
      sharingEnabled: Boolean(channel?.publicDiscoveryOptIn) && consentActive,
      ownerSuspended: Boolean(channel?.suspended),
      profilePublished: Boolean(card?.isPublished),
    },
  });

  return NextResponse.json({
    success: true,
    data: {
      decision: result.decision,
      reason: result.reason,
      publicUrl: result.publicUrl,
      authorizesPayments: false,
      authorizesAuth: false,
      authorizesAdmission: false,
      matchingReady: false,
      alternatives: {
        qrHint: celepalmCopy("qrHint", locale),
        nfcHint: celepalmCopy("nfcHint", locale),
        profileHint: celepalmCopy("profileHint", locale),
      },
    },
  });
}
