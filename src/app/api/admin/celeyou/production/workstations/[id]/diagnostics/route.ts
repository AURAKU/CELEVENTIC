import { NextRequest, NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { exportRedactedWorkstationDiagnostics } from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireProductionPermission(Permission.PRODUCTION_HARDWARE_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const report = await exportRedactedWorkstationDiagnostics(id);
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
