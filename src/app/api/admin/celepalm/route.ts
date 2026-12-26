import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { CELEPALM_CONSENT_POLICY_VERSION } from "@/lib/celepalm/consent-policy";
import { listCelePalmProviderAdapters } from "@/lib/celepalm/provider-adapters";
import { CELEPALM_TECHNOLOGY_DECISION } from "@/lib/celepalm/technology-decision";
import { CELEPALM_TERMINAL_PAYMENT_POLICY } from "@/lib/celepalm/terminal-payment";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { adminCelePalmEnrollmentStats } from "@/services/celepalm/channel-preference.service";
import { prisma } from "@/lib/prisma";
import { getCelePalmShareSessionStore } from "@/lib/celepalm/share-session-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin CelePalm consent ledger.
 * Returns consent metadata only. Never returns palm images, templates, or embeddings.
 */
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || "20") || 20));
  const rows = getCelePalmConsentStore()
    .read()
    .slice()
    .sort((a, b) => (a.acceptedAt < b.acceptedAt ? 1 : a.acceptedAt > b.acceptedAt ? -1 : 0));
  const total = rows.length;
  const start = (page - 1) * limit;
  const items = rows.slice(start, start + limit).map((row) => ({
    id: row.id,
    userId: row.userId,
    policyVersion: row.policyVersion,
    acceptedAt: row.acceptedAt,
    withdrawnAt: row.withdrawnAt,
    active: row.withdrawnAt === null && row.policyVersion === CELEPALM_CONSENT_POLICY_VERSION,
  }));

  const matcher = getCelePalmMatcher();
  const stats = await adminCelePalmEnrollmentStats().catch(() => ({
    preferenceRows: 0,
    enrollmentRows: 0,
    blockedMatcherRows: 0,
    activeCredentialRefs: 0,
    templatesStored: false as const,
    matchingReady: false,
  }));
  const recentFailures = await prisma.celePalmSecurityEvent
    .findMany({
      where: { kind: { in: ["ENROLLMENT_BLOCKED", "CHALLENGE_CONSUMED", "CONSENT_WITHDRAWN"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, userId: true, kind: true, createdAt: true },
    })
    .catch(() => []);

  return NextResponse.json({
    success: true,
    data: {
      matchingReady: matcher.recognizes,
      authorizesPayments: matcher.authorizesPayments,
      templatesStored: false,
      policyVersion: CELEPALM_CONSENT_POLICY_VERSION,
      page,
      limit,
      total,
      items,
      providers: listCelePalmProviderAdapters(),
      technology: CELEPALM_TECHNOLOGY_DECISION,
      terminalPayment: CELEPALM_TERMINAL_PAYMENT_POLICY,
      flags: {
        cameraPreview: isEcosystemFeatureEnabled("celepalmCameraPreview"),
        enrollmentUi: isEcosystemFeatureEnabled("celepalmEnrollmentUi"),
        publicOneToMany: false,
        biometricPaymentAuthorization: false,
      },
      stats,
      shareSessions: (() => {
        const rows = getCelePalmShareSessionStore().read();
        return {
          total: rows.length,
          pending: rows.filter((row) => row.status === "PENDING").length,
          revoked: rows.filter((row) => row.status === "REVOKED").length,
          expired: rows.filter((row) => row.status === "EXPIRED").length,
          completed: rows.filter((row) => row.status === "COMPLETED").length,
          failed: rows.filter((row) => row.status === "FAILED").length,
          biometricImages: 0,
        };
      })(),
      recentFailures,
      retention: {
        rawImagesRetained: false,
        templatesStored: false,
        consentMetadataOnly: true,
      },
    },
  });
}
