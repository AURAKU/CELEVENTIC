import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { CELEPALM_ADDON, CELEPALM_HONEST_MATCHING_NOTE } from "@/lib/celepalm/addon";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const matcher = getCelePalmMatcher();
  const cards = await listCelePalmCardStatus(session.user.id);
  const consentActive = Boolean(findActiveConsent(getCelePalmConsentStore(), session.user.id));

  return NextResponse.json({
    success: true,
    data: {
      addon: CELEPALM_ADDON,
      matchingReady: matcher.recognizes,
      matchingReason: matcher.recognizes ? null : "MATCHER_NOT_CONFIGURED",
      honestNote: CELEPALM_HONEST_MATCHING_NOTE,
      enrollmentUiEnabled: isEcosystemFeatureEnabled("celepalmEnrollmentUi"),
      consentActive,
      cards,
    },
  });
}
