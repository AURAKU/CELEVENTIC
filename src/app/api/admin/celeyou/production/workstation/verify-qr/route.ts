import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { recordQrVerificationAtWorkstation } from "@/services/celeyou-production/encoding.service";

export const dynamic = "force-dynamic";

const qrVerifySchema = z.object({
  physicalCardId: z.string().min(1),
  scannedUrl: z.string().url().max(500),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_NFC_VERIFY);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = qrVerifySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid QR verification payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await recordQrVerificationAtWorkstation({
      physicalCardId: parsed.data.physicalCardId,
      actorUserId: session.user.id,
      scannedUrl: parsed.data.scannedUrl,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
