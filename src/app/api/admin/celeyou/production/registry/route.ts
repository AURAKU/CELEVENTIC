import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  listPhysicalCards,
  listPhysicalCardsCursor,
  registerPhysicalCardForDigitalCard,
} from "@/services/celeyou-production/registry.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const trackerParam = searchParams.get("trackerCapable");
    const filters = {
      search: searchParams.get("search"),
      lifecycleStatus: searchParams.get("lifecycleStatus"),
      encodingStatus: searchParams.get("encodingStatus"),
      verificationStatus: searchParams.get("verificationStatus"),
      qualityStatus: searchParams.get("qualityStatus"),
      productClass: searchParams.get("productClass"),
      chipset: searchParams.get("chipset"),
      manufacturer: searchParams.get("manufacturer"),
      supplierId: searchParams.get("supplierId"),
      batchId: searchParams.get("batchId"),
      authenticityStatus: searchParams.get("authenticityStatus"),
      trackerCapable:
        trackerParam === "true" ? true : trackerParam === "false" ? false : null,
      includeSimulated: searchParams.get("includeSimulated") === "true",
    };

    if (searchParams.get("pagination") === "cursor" || searchParams.has("cursor")) {
      const data = await listPhysicalCardsCursor({
        ...filters,
        cursor: searchParams.get("cursor"),
        limit: searchParams.get("limit"),
      });
      return NextResponse.json({ success: true, data });
    }

    const data = await listPhysicalCards({
      ...filters,
      page: searchParams.get("page"),
      limit: searchParams.get("limit"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[celeyou.production.registry.list]", error);
    const { status, body } = toProductionErrorPayload(error);
    return NextResponse.json(body, { status });
  }
}

const registerSchema = z.object({
  digitalCardId: z.string().min(1),
  skuId: z.string().optional().nullable(),
  productVariant: z.string().max(80).optional().nullable(),
  material: z.string().max(80).optional().nullable(),
  color: z.string().max(60).optional().nullable(),
  nfcUid: z.string().max(64).optional().nullable(),
  chipTechnology: z.string().max(64).optional().nullable(),
  chipManufacturer: z.string().max(64).optional().nullable(),
  detectedCapacityBytes: z.number().int().positive().max(1_000_000).optional().nullable(),
  workstationId: z.string().optional().nullable(),
  adapterUsed: z.string().max(60).optional().nullable(),
  deviceModel: z.string().max(120).optional().nullable(),
  productionOrderId: z.string().optional().nullable(),
  productionBatchId: z.string().optional().nullable(),
  isSimulatedData: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_CARD_REGISTER);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const correlationId = req.headers.get("x-correlation-id") || randomUUID();
  const parsed = registerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Invalid request", code: "DESTINATION_INVALID", correlationId },
      { status: 400 }
    );
  }
  try {
    const card = await registerPhysicalCardForDigitalCard({
      ...parsed.data,
      actorUserId: session.user.id,
      correlationId,
    });
    return NextResponse.json({ success: true, data: card, correlationId }, { status: 201 });
  } catch (error) {
    const { status, body } = toProductionErrorPayload(error, correlationId);
    return NextResponse.json(body, { status });
  }
}
