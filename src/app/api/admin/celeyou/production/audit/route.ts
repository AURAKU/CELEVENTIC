import { NextRequest, NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { listProductionAuditEvents } from "@/services/celeyou-production/audit.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_AUDIT_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const data = await listProductionAuditEvents({
    page: searchParams.get("page"),
    limit: searchParams.get("limit"),
    operationType: searchParams.get("operationType"),
    physicalCardId: searchParams.get("physicalCardId"),
    operatorUserId: searchParams.get("operatorUserId"),
    correlationId: searchParams.get("correlationId"),
    search: searchParams.get("search"),
  });
  return NextResponse.json({ success: true, data });
}
