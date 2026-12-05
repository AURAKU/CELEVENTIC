import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { recordProductionAuditEvent } from "./audit.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

export async function listInventoryAndSupplyChain(input: {
  page?: number | string | null;
  limit?: number | string | null;
  category?: string | null;
  lowStockOnly?: boolean;
}) {
  await ensureProductionHubBaselineDefaults();
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const skuWhere: Prisma.ProductSkuWhereInput = { isActive: true };
  if (input.category && input.category !== "all") {
    skuWhere.category = input.category;
  }

  const [skus, suppliers, purchaseOrders, lots, movements, totalMovements] = await Promise.all([
    prisma.productSku.findMany({
      where: skuWhere,
      orderBy: [{ category: "asc" }, { skuCode: "asc" }],
      include: {
        inventoryLots: {
          select: {
            id: true,
            lotCode: true,
            availableQty: true,
            reservedQty: true,
            damagedQty: true,
            quarantinedQty: true,
            unitCostMinor: true,
            warehouseLocation: true,
          },
        },
      },
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, take: 50 }),
    prisma.purchaseOrder.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { supplier: { select: { id: true, name: true, code: true } } },
    }),
    prisma.inventoryLot.findMany({
      orderBy: { receivedAt: "desc" },
      take: 50,
      include: {
        sku: { select: { id: true, skuCode: true, name: true, category: true } },
        supplier: { select: { id: true, name: true } },
      },
    }),
    prisma.inventoryMovement.findMany({
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        sku: { select: { skuCode: true, name: true } },
        lot: { select: { lotCode: true } },
      },
    }),
    prisma.inventoryMovement.count(),
  ]);

  const skuSummaries = skus
    .map((s) => {
      const availableQty = s.inventoryLots.reduce((a, l) => a + l.availableQty, 0);
      const reservedQty = s.inventoryLots.reduce((a, l) => a + l.reservedQty, 0);
      const damagedQty = s.inventoryLots.reduce((a, l) => a + l.damagedQty, 0);
      const quarantinedQty = s.inventoryLots.reduce((a, l) => a + l.quarantinedQty, 0);
      const valuationMinor = s.inventoryLots.reduce(
        (a, l) => a + (l.availableQty + l.reservedQty) * l.unitCostMinor,
        0
      );
      return {
        ...s,
        availableQty,
        reservedQty,
        damagedQty,
        quarantinedQty,
        valuationMinor,
        lowStock: availableQty <= s.reorderThreshold,
      };
    })
    .filter((s) => (input.lowStockOnly ? s.lowStock : true));

  return {
    skus: skuSummaries,
    suppliers,
    purchaseOrders: purchaseOrders.map((p) => ({
      ...p,
      expectedAt: p.expectedAt?.toISOString() ?? null,
      receivedAt: p.receivedAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
    })),
    lots: lots.map((l) => ({
      ...l,
      receivedAt: l.receivedAt.toISOString(),
    })),
    movements: paginatedResult(
      movements.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
      totalMovements,
      page,
      limit
    ),
  };
}

export async function createProductSku(input: {
  skuCode: string;
  name: string;
  category: string;
  variant?: string | null;
  material?: string | null;
  color?: string | null;
  chipSpec?: string | null;
  unitCostMinor: number;
  retailPriceMinor: number;
  reorderThreshold: number;
  trackerCapable?: boolean;
  actorUserId: string;
}) {
  const sku = await prisma.productSku.create({
    data: {
      skuCode: input.skuCode.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category.trim().toLowerCase(),
      variant: input.variant?.trim() || null,
      material: input.material?.trim() || null,
      color: input.color?.trim() || null,
      chipSpec: input.chipSpec?.trim() || null,
      unitCostMinor: Math.max(0, Math.round(input.unitCostMinor)),
      retailPriceMinor: Math.max(0, Math.round(input.retailPriceMinor)),
      reorderThreshold: Math.max(0, Math.round(input.reorderThreshold)),
      trackerCapable: Boolean(input.trackerCapable),
      currency: "GHS",
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "INVENTORY_SKU_CREATED",
    resultingState: sku.skuCode,
    summary: `Created product SKU ${sku.skuCode} (${sku.category}).`,
  });
  return sku;
}

export async function createSupplierAndPurchaseOrder(input: {
  supplierCode: string;
  supplierName: string;
  contactEmail?: string | null;
  leadTimeDays?: number;
  skuId: string;
  quantity: number;
  unitCostMinor: number;
  warehouseLocation?: string;
  actorUserId: string;
}) {
  if (input.quantity <= 0) {
    throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Purchase order quantity must be positive.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.upsert({
      where: { code: input.supplierCode.trim().toUpperCase() },
      update: { name: input.supplierName.trim(), contactEmail: input.contactEmail ?? undefined },
      create: {
        code: input.supplierCode.trim().toUpperCase(),
        name: input.supplierName.trim(),
        contactEmail: input.contactEmail?.trim() || null,
        leadTimeDays: input.leadTimeDays ?? 14,
      },
    });

    const po = await tx.purchaseOrder.create({
      data: {
        poNumber: `PO-${randomUUID().slice(0, 8).toUpperCase()}`,
        supplierId: supplier.id,
        skuId: input.skuId,
        quantityOrdered: input.quantity,
        unitCostMinor: Math.max(0, Math.round(input.unitCostMinor)),
        status: "ORDERED",
        currency: "GHS",
        notes: JSON.stringify({
          warehouseLocation: input.warehouseLocation ?? "MAIN-VAULT",
        }),
        createdByUserId: input.actorUserId,
      },
    });

    return { supplier, po };
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "PURCHASE_ORDER_CREATED",
    resultingState: result.po.poNumber,
    summary: `Created purchase order ${result.po.poNumber} with supplier ${result.supplier.name}.`,
  });

  return result;
}

export async function receiveInventoryLot(input: {
  skuId: string;
  supplierId?: string | null;
  purchaseOrderId?: string | null;
  warehouseLocation?: string;
  quantity: number;
  unitCostMinor: number;
  idempotencyKey?: string;
  actorUserId: string;
}) {
  if (input.quantity <= 0) {
    throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Received quantity must be greater than zero.");
  }

  const idem = input.idempotencyKey ?? `rcv-${randomUUID()}`;
  const existingMove = await prisma.inventoryMovement.findUnique({
    where: { idempotencyKey: idem },
    include: { lot: true },
  });
  if (existingMove?.lot) {
    return existingMove.lot;
  }

  const lot = await prisma.$transaction(async (tx) => {
    const createdLot = await tx.inventoryLot.create({
      data: {
        lotCode: `LOT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID()
          .slice(0, 5)
          .toUpperCase()}`,
        skuId: input.skuId,
        supplierId: input.supplierId ?? null,
        purchaseOrderId: input.purchaseOrderId ?? null,
        warehouseLocation: input.warehouseLocation?.trim() || "MAIN-VAULT",
        initialQty: input.quantity,
        availableQty: input.quantity,
        unitCostMinor: Math.max(0, Math.round(input.unitCostMinor)),
        currency: "GHS",
      },
    });

    await tx.inventoryMovement.create({
      data: {
        skuId: input.skuId,
        lotId: createdLot.id,
        movementType: "RECEIVE",
        quantityDelta: input.quantity,
        previousQty: 0,
        nextQty: input.quantity,
        referenceType: input.purchaseOrderId ? "PURCHASE_ORDER" : "DIRECT_RECEIPT",
        referenceId: input.purchaseOrderId ?? createdLot.id,
        idempotencyKey: idem,
        reason: `Goods received into ${createdLot.warehouseLocation}`,
        actorUserId: input.actorUserId,
      },
    });

    if (input.purchaseOrderId) {
      await tx.purchaseOrder.update({
        where: { id: input.purchaseOrderId },
        data: { status: "RECEIVED", receivedAt: new Date() },
      });
    }

    return createdLot;
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "INVENTORY_LOT_RECEIVED",
    resultingState: lot.lotCode,
    summary: `Received ${input.quantity} units into lot ${lot.lotCode}.`,
  });

  return lot;
}

/**
 * Transactional stock movement enforcing negative-inventory prevention unless
 * explicitly authorized via `allowNegativeOverride`.
 */
export async function executeInventoryMovement(input: {
  lotId: string;
  movementType:
    | "RESERVE"
    | "RELEASE_RESERVATION"
    | "CONSUME"
    | "DAMAGE"
    | "QUARANTINE"
    | "ADJUST_UP"
    | "ADJUST_DOWN"
    | "TRANSFER";
  quantity: number;
  reason: string;
  targetWarehouseLocation?: string;
  referenceType?: string;
  referenceId?: string;
  idempotencyKey?: string;
  allowNegativeOverride?: boolean;
  actorUserId: string;
}) {
  if (input.quantity <= 0) {
    throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Movement quantity must be positive.");
  }

  const idem = input.idempotencyKey ?? `mov-${randomUUID()}`;
  const duplicate = await prisma.inventoryMovement.findUnique({ where: { idempotencyKey: idem } });
  if (duplicate) return duplicate;

  const movement = await prisma.$transaction(async (tx) => {
    const lot = await tx.inventoryLot.findUnique({ where: { id: input.lotId } });
    if (!lot) {
      throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Inventory lot not found.");
    }

    let nextAvailable = lot.availableQty;
    let nextReserved = lot.reservedQty;
    let nextDamaged = lot.damagedQty;
    let nextQuarantined = lot.quarantinedQty;
    let delta = 0;

    switch (input.movementType) {
      case "RESERVE":
        if (lot.availableQty < input.quantity) {
          throw new ProductionHubError(
            "INVENTORY_UNAVAILABLE",
            `Insufficient available stock (${lot.availableQty}) in lot ${lot.lotCode} to reserve ${input.quantity}.`
          );
        }
        nextAvailable -= input.quantity;
        nextReserved += input.quantity;
        delta = -input.quantity;
        break;
      case "RELEASE_RESERVATION":
        if (lot.reservedQty < input.quantity) {
          throw new ProductionHubError(
            "INVENTORY_UNAVAILABLE",
            `Insufficient reserved stock (${lot.reservedQty}) in lot ${lot.lotCode}.`
          );
        }
        nextReserved -= input.quantity;
        nextAvailable += input.quantity;
        delta = input.quantity;
        break;
      case "CONSUME":
        // Consume from reserved first if available, else available stock
        if (lot.reservedQty >= input.quantity) {
          nextReserved -= input.quantity;
        } else {
          const remainingNeeded = input.quantity - lot.reservedQty;
          if (lot.availableQty < remainingNeeded) {
            throw new ProductionHubError(
              "INVENTORY_UNAVAILABLE",
              `Insufficient stock in lot ${lot.lotCode} to consume ${input.quantity}.`
            );
          }
          nextReserved = 0;
          nextAvailable -= remainingNeeded;
        }
        delta = -input.quantity;
        break;
      case "DAMAGE":
        if (lot.availableQty < input.quantity) {
          throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Available quantity too low.");
        }
        nextAvailable -= input.quantity;
        nextDamaged += input.quantity;
        delta = -input.quantity;
        break;
      case "QUARANTINE":
        if (lot.availableQty < input.quantity) {
          throw new ProductionHubError("INVENTORY_UNAVAILABLE", "Available quantity too low.");
        }
        nextAvailable -= input.quantity;
        nextQuarantined += input.quantity;
        delta = -input.quantity;
        break;
      case "ADJUST_UP":
        nextAvailable += input.quantity;
        delta = input.quantity;
        break;
      case "ADJUST_DOWN":
        if (lot.availableQty < input.quantity && !input.allowNegativeOverride) {
          throw new ProductionHubError(
            "INVENTORY_UNAVAILABLE",
            "Negative inventory prevented. Requires explicit adjustment override authorization."
          );
        }
        nextAvailable -= input.quantity;
        delta = -input.quantity;
        break;
      case "TRANSFER":
        break;
    }

    await tx.inventoryLot.update({
      where: { id: lot.id },
      data: {
        availableQty: nextAvailable,
        reservedQty: nextReserved,
        damagedQty: nextDamaged,
        quarantinedQty: nextQuarantined,
        warehouseLocation:
          input.movementType === "TRANSFER" && input.targetWarehouseLocation
            ? input.targetWarehouseLocation.trim()
            : lot.warehouseLocation,
      },
    });

    return tx.inventoryMovement.create({
      data: {
        skuId: lot.skuId,
        lotId: lot.id,
        movementType: input.movementType,
        quantityDelta: delta,
        previousQty: lot.availableQty,
        nextQty: nextAvailable,
        referenceType: input.referenceType ?? "MANUAL",
        referenceId: input.referenceId ?? lot.id,
        idempotencyKey: idem,
        reason: input.reason.trim(),
        actorUserId: input.actorUserId,
      },
    });
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: `INVENTORY_${input.movementType}`,
    previousState: String(movement.previousQty),
    resultingState: String(movement.nextQty),
    summary: `Inventory ${input.movementType} (${input.quantity}) on lot ${input.lotId}: ${input.reason}`,
  });

  return movement;
}
