import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { getPreferredCelePalmCardId, getCelePalmPreferenceStore } from "@/lib/celepalm/preference-store";
import {
  createOwnerShareSession,
  ownerShareGuestPath,
  revokeOwnerShareSessions,
} from "@/lib/celepalm/share-session";
import {
  getCelePalmShareSessionStore,
  listOwnerShareSessions,
  publicShareSessionView,
} from "@/lib/celepalm/share-session-store";
import { getCelePalmChannelPreference } from "@/services/celepalm/channel-preference.service";
import { listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { rateLimit } from "@/lib/rate-limit";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function ownerGates(userId: string) {
  const consentActive = Boolean(findActiveConsent(getCelePalmConsentStore(), userId));
  const channel = await getCelePalmChannelPreference(userId).catch(() => null);
  const cards = await listCelePalmCardStatus(userId);
  const preferredId = getPreferredCelePalmCardId(getCelePalmPreferenceStore(), userId);
  const card = cards.find((c) => c.cardId === preferredId) ?? cards.find((c) => c.isPublished) ?? cards[0];
  return {
    consentActive,
    sharingEnabled: Boolean(channel?.publicDiscoveryOptIn) && consentActive,
    ownerSuspended: Boolean(channel?.suspended),
    profilePublished: Boolean(card?.isPublished),
    cardId: card?.cardId ?? "",
    publicUrl: card?.publicUrl ?? null,
  };
}

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = listOwnerShareSessions(getCelePalmShareSessionStore(), session.user.id).slice(0, 10);
  return NextResponse.json({
    success: true,
    data: {
      matchingReady: false,
      authorizesPayments: false,
      sessions: rows.map((row) => ({
        ...publicShareSessionView(row),
        guestPath: ownerShareGuestPath(row),
        lastDecision: row.lastDecision,
        attemptCount: row.attemptCount,
      })),
    },
  });
}

export async function POST(req: Request) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimit(`celepalm:share-create:${session.user.id}`, 10, 60, {
    riskTier: "high_risk",
  });
  if (!limited.success) {
    return NextResponse.json({ success: false, error: celepalmCopy("rateLimited", locale) }, { status: 429 });
  }
  const gates = await ownerGates(session.user.id);
  const created = createOwnerShareSession(getCelePalmShareSessionStore(), session.user.id, gates);
  if (!created.ok) {
    return NextResponse.json({ success: false, error: created.reason, matchingReady: false }, { status: 400 });
  }
  return NextResponse.json({
    success: true,
    data: {
      ...publicShareSessionView(created.session),
      guestPath: ownerShareGuestPath(created.session),
      matchingReady: false,
      authorizesPayments: false,
    },
  });
}

export async function DELETE() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const changed = revokeOwnerShareSessions(getCelePalmShareSessionStore(), session.user.id);
  return NextResponse.json({ success: true, data: { revoked: changed, matchingReady: false } });
}
