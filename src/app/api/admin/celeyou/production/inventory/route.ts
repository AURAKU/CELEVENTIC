import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  createProductSku,
  createSupplierAndPurchaseOrder,
  executeInventoryMovement,
  listInventoryAndSupplyChain,
  receiveInventoryLot,
} from "@/services/celeyou-production/inventory.service";

export const dynamic = "force-dynamic";

const inventoryActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_SKU"),
    skuCode: z.string().min(2).max(60),
    name: z.string().min(2).max(160),
    category: z.string().min(2).max(40),
    variant: z.string().nullable().optional(),
    material: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    chipSpec: z.string().nullable().optional(),
    unitCostMinor: z.number().int().min(0),
    retailPriceMinor: z.number().int().min(0),
    reorderThreshold: z.number().int().min(0),
    trackerCapable: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("CREATE_PO"),
    supplierCode: z.string().min(2).max(40),
    supplierName: z.string().min(2).max(120),
    contactEmail: z.string().email().nullable().optional(),
    leadTimeDays: z.number().int().min(1).max(365).optional(),
    skuId: z.string().min(1),
    quantity: z.number().int().positive(),
    unitCostMinor: z.number().int().min(0),
    warehouseLocation: z.string().max(60).optional(),
  }),
  z.object({
    action: z.literal("RECEIVE_LOT"),
    skuId: z.string().min(1),
    supplierId: z.string().nullable().optional(),
    purchaseOrderId: z.string().nullable().optional(),
    warehouseLocation: z.string().max(60).optional(),
    quantity: z.number().int().positive(),
    unitCostMinor: z.number().int().min(0),
    idempotencyKey: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("MOVEMENT"),
    lotId: z.string().min(1),
    movementType: z.enum([
      "RESERVE",
      "RELEASE_RESERVATION",
      "CONSUME",
      "DAMAGE",
      "QUARANTINE",
      "ADJUST_UP",
      "ADJUST_DOWN",
      "TRANSFER",
    ]),
    quantity: z.number().int().positive(),
    reason: z.string().min(2).max(400),
    targetWarehouseLocation: z.string().max(60).optional(),
    idempotencyKey: z.string().max(120).optional(),
    allowNegativeOverride: z.boolean().optional(),
  }),
]);

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listInventoryAndSupplyChain({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      category: url.searchParams.get("category"),
      lowStockOnly: url.searchParams.get("lowStockOnly") === "true",
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_INVENTORY_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = inventoryActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid inventory input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const d = parsed.data;
    if (d.action === "CREATE_SKU") {
      const sku = await createProductSku({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: sku }, { status: 201 });
    }
    if (d.action === "CREATE_PO") {
      const po = await createSupplierAndPurchaseOrder({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: po }, { status: 201 });
    }
    if (d.action === "RECEIVE_LOT") {
      const lot = await receiveInventoryLot({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: lot }, { status: 201 });
    }

    if (d.allowNegativeOverride) {
      const elevated = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
      if (!elevated) {
        return NextResponse.json(
          { error: "Negative inventory override requires PRODUCTION_MANAGE permission." },
          { status: 403 }
        );
      }
    }

    const mov = await executeInventoryMovement({ ...d, actorUserId: session.user.id });
    return NextResponse.json({ success: true, data: mov }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
