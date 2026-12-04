import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto/sha256-hex";
import { parsePaginationInput, paginatedResult, ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import {
  buildCursorPage,
  clampCursorLimit,
  decodeCursor,
  type CursorPage,
} from "@/lib/ecosystem/cursor-pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { assertCardLifecycleTransition } from "@/lib/celeyou-production/state-machine";
import {
  buildApprovedPhysicalNfcUrl,
  generateProductionSerialNumber,
  generatePhysicalCardPublicToken,
} from "@/lib/celeyou-production/tokens";
import type { PhysicalCardLifecycleStatus } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";

export interface PhysicalCardInventoryFilters {
  search?: string | null;
  lifecycleStatus?: string | null;
  encodingStatus?: string | null;
  verificationStatus?: string | null;
  qualityStatus?: string | null;
  productClass?: string | null;
  chipset?: string | null;
  manufacturer?: string | null;
  supplierId?: string | null;
  batchId?: string | null;
  authenticityStatus?: string | null;
  trackerCapable?: boolean | null;
  includeSimulated?: boolean;
}

export function buildPhysicalCardFilterWhere(
  input: PhysicalCardInventoryFilters
): Prisma.PhysicalCardWhereInput {
  const where: Prisma.PhysicalCardWhereInput = {};
  if (!input.includeSimulated) {
    where.isSimulatedData = false;
  }
  if (input.lifecycleStatus && input.lifecycleStatus !== "all") {
    where.lifecycleStatus = input.lifecycleStatus;
  }
  if (input.encodingStatus && input.encodingStatus !== "all") {
    where.encodingStatus = input.encodingStatus;
  }
  if (input.verificationStatus && input.verificationStatus !== "all") {
    where.verificationStatus = input.verificationStatus;
  }
  if (input.qualityStatus && input.qualityStatus !== "all") {
    where.qualityStatus = input.qualityStatus;
  }
  if (input.productClass && input.productClass !== "all") {
    where.productClass = input.productClass;
  }
  if (input.chipset && input.chipset !== "all") {
    where.chipTechnology = { contains: input.chipset.trim() };
  }
  if (input.manufacturer && input.manufacturer !== "all") {
    where.chipManufacturer = { contains: input.manufacturer.trim() };
  }
  if (input.supplierId && input.supplierId !== "all") {
    where.inventoryLot = { supplierId: input.supplierId };
  }
  if (input.batchId && input.batchId !== "all") {
    where.productionBatchId = input.batchId;
  }
  if (input.authenticityStatus && input.authenticityStatus !== "all") {
    where.authenticityStatus = input.authenticityStatus;
  }
  if (typeof input.trackerCapable === "boolean") {
    where.sku = { trackerCapable: input.trackerCapable };
  }

  const q = (input.search ?? "").trim();
  if (q) {
    where.OR = [
      { serialNumber: { contains: q } },
      { publicToken: { contains: q } },
      { nfcUid: { contains: q } },
      { digitalCard: { displayName: { contains: q } } },
      { digitalCard: { slug: { contains: q } } },
      { customerUser: { name: { contains: q } } },
      { customerUser: { email: { contains: q } } },
    ];
  }
  return where;
}

export async function listPhysicalCards(
  input: PhysicalCardInventoryFilters & {
    page?: number | string | null;
    limit?: number | string | null;
  }
) {
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );
  const where = buildPhysicalCardFilterWhere(input);

  const [rows, total] = await Promise.all([
    prisma.physicalCard.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: limit,
      include: {
        digitalCard: {
          select: {
            id: true,
            displayName: true,
            slug: true,
            subscriptionStatus: true,
            isPublished: true,
            deletedAt: true,
          },
        },
        customerUser: { select: { id: true, name: true, email: true } },
        sku: {
          select: {
            id: true,
            skuCode: true,
            name: true,
            category: true,
            productClass: true,
            trackerCapable: true,
            trackingNetwork: true,
          },
        },
        inventoryLot: {
          select: {
            id: true,
            lotCode: true,
            supplierId: true,
            supplier: { select: { id: true, name: true, code: true } },
          },
        },
        workstation: { select: { id: true, code: true, name: true } },
        nfcDevice: { select: { id: true, status: true, tapCount: true, lastTapAt: true } },
      },
    }),
    prisma.physicalCard.count({ where }),
  ]);

  return paginatedResult(
    rows.map((card) => ({
      ...card,
      encodedAt: card.encodedAt?.toISOString() ?? null,
      verifiedAt: card.verifiedAt?.toISOString() ?? null,
      deliveredAt: card.deliveredAt?.toISOString() ?? null,
      revokedAt: card.revokedAt?.toISOString() ?? null,
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt.toISOString(),
      nfcDevice: card.nfcDevice
        ? {
            ...card.nfcDevice,
            lastTapAt: card.nfcDevice.lastTapAt?.toISOString() ?? null,
          }
        : null,
    })),
    total,
    page,
    limit
  );
}

/**
 * Bounded cursor-paginated physical card inventory query supporting all 9
 * Production Hub filter dimensions (category/productClass, chipset,
 * manufacturer, supplier, batch, authenticity, NFC verification, tracking
 * capabilities, and QC status).
 */
export async function listPhysicalCardsCursor(
  input: PhysicalCardInventoryFilters & {
    cursor?: string | null;
    limit?: number | string | null;
  },
  db = prisma
): Promise<CursorPage<Record<string, unknown>>> {
  const limit = clampCursorLimit(input.limit ?? ADMIN_TABLE_LIMIT);
  const baseWhere = buildPhysicalCardFilterWhere(input);
  const decoded = decodeCursor(input.cursor);

  const where: Prisma.PhysicalCardWhereInput =
    decoded && decoded.kind === "ts_id"
      ? {
          AND: [
            baseWhere,
            {
              OR: [
                { createdAt: { lt: new Date(decoded.ts) } },
                { createdAt: new Date(decoded.ts), id: { lt: decoded.id } },
              ],
            },
          ],
        }
      : baseWhere;

  const rows = await db.physicalCard.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: {
      digitalCard: {
        select: { id: true, displayName: true, slug: true, isPublished: true },
      },
      sku: {
        select: {
          id: true,
          skuCode: true,
          name: true,
          category: true,
          productClass: true,
          trackerCapable: true,
          trackingNetwork: true,
        },
      },
      inventoryLot: {
        select: {
          id: true,
          lotCode: true,
          supplierId: true,
          supplier: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  const serialized = rows.map((card) => ({
    ...card,
    encodedAt: card.encodedAt?.toISOString() ?? null,
    verifiedAt: card.verifiedAt?.toISOString() ?? null,
    deliveredAt: card.deliveredAt?.toISOString() ?? null,
    revokedAt: card.revokedAt?.toISOString() ?? null,
    createdAt: card.createdAt.toISOString(),
    updatedAt: card.updatedAt.toISOString(),
  }));

  return buildCursorPage(serialized, limit, (item) => ({
    kind: "ts_id",
    ts: item.createdAt,
    id: item.id,
  }));
}

export async function getPhysicalCardDetail(id: string) {
  const card = await prisma.physicalCard.findUnique({
    where: { id },
    include: {
      digitalCard: {
        select: {
          id: true,
          slug: true,
          publicToken: true,
          displayName: true,
          title: true,
          company: true,
          email: true,
          phone: true,
          avatarUrl: true,
          themeId: true,
          socials: true,
          subscriptionStatus: true,
          subscriptionExpiresAt: true,
          isPublished: true,
          deletedAt: true,
        },
      },
      customerUser: { select: { id: true, name: true, email: true, status: true } },
      organization: { select: { id: true, name: true, slug: true } },
      sku: true,
      nfcDevice: true,
      workstation: { select: { id: true, code: true, name: true } },
      productionOperator: { select: { id: true, name: true, email: true } },
      encodingOperations: { orderBy: { startedAt: "desc" }, take: 20 },
      verifications: { orderBy: { checkedAt: "desc" }, take: 20 },
      qualityInspections: { orderBy: { inspectedAt: "desc" }, take: 20 },
      dispatches: { orderBy: { createdAt: "desc" }, take: 10 },
      warrantyClaims: { orderBy: { openedAt: "desc" }, take: 10 },
      trackerRecord: true,
    },
  });
  return card;
}

export async function registerPhysicalCardForDigitalCard(input: {
  digitalCardId: string;
  actorUserId: string;
  skuId?: string | null;
  productVariant?: string | null;
  material?: string | null;
  color?: string | null;
  nfcUid?: string | null;
  chipTechnology?: string | null;
  chipManufacturer?: string | null;
  detectedCapacityBytes?: number | null;
  workstationId?: string | null;
  adapterUsed?: string | null;
  deviceModel?: string | null;
  productionOrderId?: string | null;
  productionBatchId?: string | null;
  isSimulatedData?: boolean;
  correlationId?: string;
}) {
  if (input.isSimulatedData && process.env.NODE_ENV === "production") {
    throw new ProductionHubError(
      "PERMISSION_DENIED",
      "Simulated hardware cannot register verified physical cards in production."
    );
  }

  const digitalCard = await prisma.digitalBusinessCard.findUnique({
    where: { id: input.digitalCardId },
    select: {
      id: true,
      userId: true,
      slug: true,
      publicToken: true,
      displayName: true,
      deletedAt: true,
      user: { select: { organizationId: true } },
    },
  });
  if (!digitalCard || digitalCard.deletedAt) {
    throw new ProductionHubError(
      "DESTINATION_UNAVAILABLE",
      "Selected digital card does not exist or has been deleted."
    );
  }

  const sku = input.skuId
    ? await prisma.productSku.findUnique({ where: { id: input.skuId } })
    : null;

  const created = await prisma.$transaction(async (tx) => {
    const publicToken = generatePhysicalCardPublicToken();
    const nfcUrl = buildApprovedPhysicalNfcUrl(publicToken);
    const serialNumber = generateProductionSerialNumber();

    // Only create live SmartCardNfcDevice for non-simulated products
    const nfcDevice = input.isSimulatedData
      ? null
      : await tx.smartCardNfcDevice.create({
          data: {
            cardId: digitalCard.id,
            publicToken,
            claimSecretHash: sha256Hex(randomBytes(32).toString("base64url")),
            name: `${digitalCard.displayName} (${serialNumber})`,
            deviceType: sku?.category === "sticker" ? "sticker" : "card",
            status: "ACTIVE",
          },
        });

    const card = await tx.physicalCard.create({
      data: {
        publicToken,
        serialNumber,
        nfcDeviceId: nfcDevice?.id ?? null,
        digitalCardId: digitalCard.id,
        customerUserId: digitalCard.userId,
        organizationId: digitalCard.user?.organizationId ?? null,
        skuId: sku?.id ?? null,
        productVariant: input.productVariant ?? sku?.variant ?? null,
        material: input.material ?? sku?.material ?? null,
        color: input.color ?? sku?.color ?? null,
        productionOrderId: input.productionOrderId ?? null,
        productionBatchId: input.productionBatchId ?? null,
        nfcUid: input.nfcUid ?? null,
        chipTechnology: input.chipTechnology ?? null,
        chipManufacturer: input.chipManufacturer ?? null,
        detectedCapacityBytes: input.detectedCapacityBytes ?? null,
        nfcDestinationUrl: nfcUrl,
        printedQrDestinationUrl: `${nfcUrl.replace("/n/", "/c/")}`.startsWith("http")
          ? `https://www.celeventic.com/c/${digitalCard.publicToken}`
          : null,
        encodingStatus: "NOT_STARTED",
        verificationStatus: "UNVERIFIED",
        qualityStatus: "PENDING",
        lifecycleStatus: "ASSIGNED",
        productionOperatorId: input.actorUserId,
        workstationId: input.workstationId ?? null,
        adapterUsed: input.adapterUsed ?? null,
        deviceModel: input.deviceModel ?? null,
        unitCostMinor: sku?.unitCostMinor ?? 0,
        currency: sku?.currency ?? "GHS",
        isSimulatedData: Boolean(input.isSimulatedData),
      },
    });

    await recordProductionAuditEvent(
      {
        correlationId: input.correlationId,
        operatorUserId: input.actorUserId,
        workstationId: input.workstationId ?? null,
        physicalCardId: card.id,
        orderId: input.productionOrderId ?? null,
        batchId: input.productionBatchId ?? null,
        operationType: "CARD_REGISTERED",
        previousState: null,
        resultingState: "ASSIGNED",
        summary: `Registered physical card ${card.serialNumber} for ${digitalCard.displayName}`,
        meta: {
          digitalCardId: digitalCard.id,
          serialNumber: card.serialNumber,
          isSimulatedData: card.isSimulatedData,
        },
        mirrorPlatformAudit: true,
      },
      tx
    );

    return card;
  });

  return created;
}

export type PhysicalCardLifecycleAction =
  | "suspend"
  | "reactivate"
  | "lost"
  | "stolen"
  | "defective"
  | "retire"
  | "replace";

export async function applyPhysicalCardLifecycleAction(input: {
  physicalCardId: string;
  action: PhysicalCardLifecycleAction;
  actorUserId: string;
  reason: string;
  correlationId?: string;
}) {
  const reason = input.reason.trim();
  if (reason.length < 8) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Provide an audit reason of at least 8 characters for physical card lifecycle changes."
    );
  }

  return prisma.$transaction(async (tx) => {
    const card = await tx.physicalCard.findUnique({
      where: { id: input.physicalCardId },
      include: { digitalCard: true },
    });
    if (!card) {
      throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.", {
        httpStatus: 404,
      });
    }

    const from = card.lifecycleStatus as PhysicalCardLifecycleStatus;

    if (input.action === "replace") {
      assertCardLifecycleTransition(from, "REPLACED");
      if (!card.digitalCardId || !card.digitalCard || card.digitalCard.deletedAt) {
        throw new ProductionHubError(
          "DESTINATION_UNAVAILABLE",
          "Cannot replace a physical card without an active digital card."
        );
      }
      const newPublicToken = generatePhysicalCardPublicToken();
      const newSerial = generateProductionSerialNumber();
      const newNfcUrl = buildApprovedPhysicalNfcUrl(newPublicToken);

      const newNfcDevice = card.isSimulatedData
        ? null
        : await tx.smartCardNfcDevice.create({
            data: {
              cardId: card.digitalCardId,
              publicToken: newPublicToken,
              claimSecretHash: sha256Hex(randomBytes(32).toString("base64url")),
              name: `${card.digitalCard.displayName} (${newSerial})`,
              deviceType: "card",
              status: "ACTIVE",
            },
          });

      const replacement = await tx.physicalCard.create({
        data: {
          publicToken: newPublicToken,
          serialNumber: newSerial,
          nfcDeviceId: newNfcDevice?.id ?? null,
          digitalCardId: card.digitalCardId,
          customerUserId: card.customerUserId,
          organizationId: card.organizationId,
          skuId: card.skuId,
          productVariant: card.productVariant,
          material: card.material,
          color: card.color,
          nfcDestinationUrl: newNfcUrl,
          printedQrDestinationUrl: card.printedQrDestinationUrl,
          encodingStatus: "NOT_STARTED",
          verificationStatus: "UNVERIFIED",
          qualityStatus: "PENDING",
          lifecycleStatus: "ASSIGNED",
          replacesCardId: card.id,
          unitCostMinor: card.unitCostMinor,
          currency: card.currency,
          isSimulatedData: card.isSimulatedData,
        },
      });

      await tx.physicalCard.update({
        where: { id: card.id },
        data: {
          lifecycleStatus: "REPLACED",
          replacedByCardId: replacement.id,
          revokedAt: new Date(),
          revocationReason: reason,
        },
      });

      if (card.nfcDeviceId) {
        await tx.smartCardNfcDevice.update({
          where: { id: card.nfcDeviceId },
          data: { status: "REPLACED" },
        });
      }

      await recordProductionAuditEvent(
        {
          correlationId: input.correlationId,
          operatorUserId: input.actorUserId,
          physicalCardId: card.id,
          operationType: "CARD_REPLACED",
          previousState: from,
          resultingState: "REPLACED",
          summary: `Replaced card ${card.serialNumber} with ${replacement.serialNumber}: ${reason}`,
          meta: {
            replacementCardId: replacement.id,
            replacementSerial: replacement.serialNumber,
            reason,
          },
          mirrorPlatformAudit: true,
        },
        tx
      );

      return { cardId: card.id, lifecycleStatus: "REPLACED", replacement };
    }

    const targetMap: Record<Exclude<PhysicalCardLifecycleAction, "replace">, PhysicalCardLifecycleStatus> = {
      suspend: "SUSPENDED",
      reactivate: "ACTIVE",
      lost: "LOST",
      stolen: "STOLEN",
      defective: "DEFECTIVE",
      retire: "RETIRED",
    };
    const next = targetMap[input.action];
    assertCardLifecycleTransition(from, next);

    if (input.action === "reactivate") {
      if (card.verificationStatus !== "AUTO_VERIFIED" && card.verificationStatus !== "OPERATOR_ATTESTED") {
        throw new ProductionHubError(
          "NDEF_VERIFICATION_FAILED",
          "Cannot mark an unverified card ACTIVE."
        );
      }
    }

    const revoking = next === "LOST" || next === "STOLEN" || next === "RETIRED" || next === "DEFECTIVE";
    await tx.physicalCard.update({
      where: { id: card.id },
      data: {
        lifecycleStatus: next,
        revokedAt: revoking ? new Date() : next === "ACTIVE" ? null : card.revokedAt,
        revocationReason: revoking ? reason : next === "ACTIVE" ? null : card.revocationReason,
      },
    });

    if (card.nfcDeviceId) {
      const deviceStatus =
        next === "ACTIVE"
          ? "ACTIVE"
          : next === "LOST" || next === "STOLEN"
            ? "LOST"
            : "DISABLED";
      await tx.smartCardNfcDevice.update({
        where: { id: card.nfcDeviceId },
        data: { status: deviceStatus },
      });
    }

    await recordProductionAuditEvent(
      {
        correlationId: input.correlationId,
        operatorUserId: input.actorUserId,
        physicalCardId: card.id,
        operationType: `CARD_${next}`,
        previousState: from,
        resultingState: next,
        summary: `Physical card ${card.serialNumber} moved from ${from} to ${next}: ${reason}`,
        meta: { reason },
        mirrorPlatformAudit: true,
      },
      tx
    );

    return { cardId: card.id, lifecycleStatus: next };
  });
}
