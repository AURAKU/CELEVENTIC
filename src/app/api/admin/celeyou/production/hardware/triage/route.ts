import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { triageUnknownUsbDevice } from "@/services/celeyou-production/hardware-registry.service";

export const dynamic = "force-dynamic";

const triageSchema = z.object({
  vendorId: z.string().max(16).nullable().optional(),
  productId: z.string().max(16).nullable().optional(),
  manufacturer: z.string().max(120).nullable().optional(),
  model: z.string().max(120).nullable().optional(),
  exposedInterfaces: z.array(z.string().max(40)).min(1).max(16),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_HARDWARE_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = triageSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid triage payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await triageUnknownUsbDevice(parsed.data);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
