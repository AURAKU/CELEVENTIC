import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { canAccessAdminPanel } from "@/lib/rbac";
import { getGrowthIntegrationStatuses, merchantCenterPrepared } from "@/lib/seo/growth-integrations";
import { auditAppRouteMetadata } from "@/lib/seo/metadata-audit";

export const dynamic = "force-dynamic";

/** Admin growth intelligence — connection state only; never returns secrets. */
export async function GET() {
  const session = await getSession();
  if (!session?.user || !canAccessAdminPanel(session.user.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const integrations = getGrowthIntegrationStatuses();
  const merchant = merchantCenterPrepared();
  const metadataFindings = auditAppRouteMetadata();

  return NextResponse.json({
    success: true,
    data: {
      integrations,
      merchantCenter: merchant,
      metadataAudit: {
        findingCount: metadataFindings.length,
        findings: metadataFindings,
      },
      disclaimers: [
        "No guaranteed rankings or fabricated search volumes.",
        "GSC/GA require founder-provided credentials in environment.",
        "robots/noindex are not a substitute for authentication.",
      ],
    },
  });
}