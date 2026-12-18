import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { CELEPALM_ADDON, CELEPALM_HONEST_MATCHING_NOTE } from "@/lib/celepalm/addon";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { listCelePalmProviderAdapters } from "@/lib/celepalm/provider-adapters";
import { CELEPALM_TECHNOLOGY_DECISION } from "@/lib/celepalm/technology-decision";
import { CELEPALM_TERMINAL_PAYMENT_POLICY } from "@/lib/celepalm/terminal-payment";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { getCelePalmChannelPreference } from "@/services/celepalm/channel-preference.service";
import { listCelePalmDevices } from "@/services/celepalm/lifecycle.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const matcher = getCelePalmMatcher();
  const cards = await listCelePalmCardStatus(session.user.id);
  const consentActive = Boolean(findActiveConsent(getCelePalmConsentStore(), session.user.id));
  const channel = await getCelePalmChannelPreference(session.user.id).catch(() => null);
  const devices = await listCelePalmDevices(session.user.id, 1, 10).catch(() => null);

  return NextResponse.json({
    success: true,
    data: {
      addon: CELEPALM_ADDON,
      matchingReady: matcher.recognizes,
      matchingReason: matcher.recognizes ? null : "MATCHER_NOT_CONFIGURED",
      honestNote: CELEPALM_HONEST_MATCHING_NOTE,
      enrollmentUiEnabled: isEcosystemFeatureEnabled("celepalmEnrollmentUi"),
      cameraPreviewEnabled: isEcosystemFeatureEnabled("celepalmCameraPreview"),
      consentActive,
      cards,
      channel,
      devices: devices?.items ?? [],
      providers: listCelePalmProviderAdapters(),
      technology: CELEPALM_TECHNOLOGY_DECISION,
      terminalPayment: CELEPALM_TERMINAL_PAYMENT_POLICY,
      publicOneToMany: false,
      authorizesPayments: false,
      templatesStored: false,
    },
  });
}
