import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { createAuditLog } from "@/lib/audit";
import { integrationService } from "@/services/admin/integration.service";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const result = await integrationService.testConnection(id);
  await integrationService.recordConnectionTest(id, result);

  await createAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "integration",
    entityId: id,
    details: { test: result },
  });

  return NextResponse.json({ success: result.ok, data: result, error: result.ok ? undefined : result.message });
}
