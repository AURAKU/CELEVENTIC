import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { recordManualEncodingAttestation } from "@/services/celeyou-production/encoding.service";

export const dynamic = "force-dynamic";

const manualAttestSchema = z.object({
  physicalCardId: z.string().min(1),
  attestedReadbackUrl: z.string().url().max(500),
  externalToolUsed: z.string().min(2).max(160),
  confirmedTestedOnPhone: z.literal(true),
  nfcUid: z.string().max(64).nullable().optional(),
  chipTechnology: z.string().max(64).nullable().optional(),
  qrVerified: z.boolean().optional(),
  notes: z.string().max(1000).nullable().optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_NFC_WRITE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = manualAttestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid manual attestation payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const correlationId = randomUUID();
    const data = await recordManualEncodingAttestation({
      ...parsed.data,
      actorUserId: session.user.id,
      correlationId,
    });
    return NextResponse.json({ success: true, data, correlationId }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
