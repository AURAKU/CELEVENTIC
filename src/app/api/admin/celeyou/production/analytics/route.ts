import { NextRequest, NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { getProductionAnalytics } from "@/services/celeyou-production/analytics.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_ANALYTICS_VIEW);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const url = new URL(req.url);
    const data = await getProductionAnalytics({
      fromIso: url.searchParams.get("from"),
      toIso: url.searchParams.get("to"),
      includeSimulated: url.searchParams.get("includeSimulated") === "true",
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
