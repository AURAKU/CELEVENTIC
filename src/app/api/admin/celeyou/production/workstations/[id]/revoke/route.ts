import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { revokeWorkstation } from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

const revokeSchema = z.object({
  reason: z.string().min(5).max(500),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireProductionPermission(Permission.PRODUCTION_WORKSTATION_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = revokeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a revocation reason (5+ characters)." },
      { status: 400 }
    );
  }

  try {
    const { id } = await context.params;
    const data = await revokeWorkstation({
      workstationId: id,
      actorUserId: session.user.id,
      reason: parsed.data.reason,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
