import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  applyPhysicalCardLifecycleAction,
  getPhysicalCardDetail,
  type PhysicalCardLifecycleAction,
} from "@/services/celeyou-production/registry.service";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const card = await getPhysicalCardDetail(id);
  if (!card) {
    return NextResponse.json({ error: "Physical card not found", code: "DESTINATION_UNAVAILABLE" }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: card });
}

const lifecycleSchema = z.object({
  action: z.enum(["suspend", "reactivate", "lost", "stolen", "defective", "retire", "replace"]),
  reason: z.string().min(8).max(500),
});

function requiredPermissionForLifecycle(action: PhysicalCardLifecycleAction): Permission {
  if (action === "replace") return Permission.PRODUCTION_CARD_REPLACE;
  if (action === "lost" || action === "stolen" || action === "retire") {
    return Permission.PRODUCTION_CARD_REVOKE;
  }
  return Permission.PRODUCTION_MANAGE;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const correlationId = req.headers.get("x-correlation-id") || randomUUID();
  const parsed = lifecycleSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Invalid lifecycle action", code: "DESTINATION_INVALID", correlationId },
      { status: 400 }
    );
  }
  const needed = requiredPermissionForLifecycle(parsed.data.action);
  const session = await requireProductionPermission(needed);
  if (!session) {
    return NextResponse.json(
      { error: "Forbidden", code: "PERMISSION_DENIED", correlationId },
      { status: 403 }
    );
  }
  const { id } = await ctx.params;
  try {
    const result = await applyPhysicalCardLifecycleAction({
      physicalCardId: id,
      action: parsed.data.action,
      actorUserId: session.user.id,
      reason: parsed.data.reason,
      correlationId,
    });
    return NextResponse.json({ success: true, data: result, correlationId });
  } catch (error) {
    const { status, body } = toProductionErrorPayload(error, correlationId);
    return NextResponse.json(body, { status });
  }
}
