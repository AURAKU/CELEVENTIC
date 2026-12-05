import { NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { getProductionCommandCenterOverview } from "@/services/celeyou-production/overview.service";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  try {
    const data = await getProductionCommandCenterOverview();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[celeyou.production.overview]", error);
    const { status, body } = toProductionErrorPayload(error);
    return NextResponse.json(body, { status });
  }
}
