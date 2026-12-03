import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { assignPhysicalCardAtWorkstation } from "@/services/celeyou-production/encoding.service";

export const dynamic = "force-dynamic";

const assignSchema = z.object({
  digitalCardId: z.string().min(1),
  skuId: z.string().min(1).nullable().optional(),
  nfcUid: z.string().max(64).nullable().optional(),
  chipTechnology: z.string().max(64).nullable().optional(),
  detectedCapacityBytes: z.number().int().min(16).max(65536).nullable().optional(),
  workstationId: z.string().min(1).nullable().optional(),
  productionJobId: z.string().min(1).nullable().optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_CARD_REGISTER);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = assignSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid assignment payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const correlationId = randomUUID();
    const card = await assignPhysicalCardAtWorkstation({
      ...parsed.data,
      actorUserId: session.user.id,
      correlationId,
    });
    return NextResponse.json({ success: true, data: card, correlationId }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
