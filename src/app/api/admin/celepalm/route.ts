import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { CELEPALM_CONSENT_POLICY_VERSION } from "@/lib/celepalm/consent-policy";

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
    },
  });
}
