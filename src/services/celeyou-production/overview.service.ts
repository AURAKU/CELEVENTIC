import { prisma } from "@/lib/prisma";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";
import { listProductionAuditEvents } from "./audit.service";
import {
  PRODUCTION_OPERATIONAL_ROLES,
  type ProductionOperationalRole,
} from "@/lib/celeyou-production/permissions";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { recordProductionAuditEvent } from "./audit.service";
import { categorizeCard } from "@/lib/celeyou-production/verification-metrics";

const WORKSTATION_ONLINE_WINDOW_MS = 90_000;

export async function getProductionCommandCenterOverview() {
  await ensureProductionHubBaselineDefaults();
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const onlineSince = new Date(now.getTime() - WORKSTATION_ONLINE_WINDOW_MS);

  const [
    awaitingEncoding,
    currentlyEncoding,
    awaitingQc,
    verifiedTodayCards,
    totalProduced,
    failedJobs,
    reconciliationRequired,
    openOrders,
    skus,
    lots,
    workstations,
    activeCardStats,
    recentAudit,
  ] = await Promise.all([
    prisma.productionJob.count({
      where: { status: { in: ["QUEUED", "CLAIMED", "ARTWORK_APPROVED", "AWAITING_ENCODING"] } },
    }),
    prisma.productionJob.count({ where: { status: "ENCODING" } }),
    prisma.productionJob.count({
      where: { status: { in: ["VERIFIED", "AWAITING_QUALITY_CONTROL"] } },
    }),
    prisma.physicalCard.findMany({
      where: {
        isSimulatedData: false,
        verifiedAt: { gte: dayStart },
      },
      select: {
        verificationStatus: true,
        encodingStatus: true,
        qualityStatus: true,
        lifecycleStatus: true,
        revokedAt: true,
        adapterUsed: true,
      },
    }),
    prisma.physicalCard.count({
      where: {
        isSimulatedData: false,
        lifecycleStatus: { in: ["PRODUCED", "ACTIVE"] },
      },
    }),
    prisma.productionJob.count({ where: { status: "FAILED" } }),
    prisma.encodingOperation.count({ where: { status: "RECONCILIATION_REQUIRED" } }),
    prisma.productionOrder.findMany({
      where: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
      select: { totalCostMinor: true, totalPriceMinor: true, quantity: true },
    }),
    prisma.productSku.findMany({
      where: { isActive: true },
      select: { id: true, skuCode: true, name: true, reorderThreshold: true, category: true },
    }),
    prisma.inventoryLot.groupBy({
      by: ["skuId"],
      _sum: { availableQty: true, reservedQty: true },
    }),
    prisma.productionWorkstation.findMany({
      orderBy: { lastHeartbeatAt: "desc" },
      take: 25,
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        osPlatform: true,
        appVersion: true,
        lastHeartbeatAt: true,
        devices: {
          where: { isConnected: true },
          select: { id: true, manufacturer: true, model: true, compatibilityStatus: true },
        },
      },
    }),
    prisma.physicalCard.aggregate({
      where: { isSimulatedData: false, lifecycleStatus: { in: ["PRODUCED", "ACTIVE"] } },
      _sum: { unitCostMinor: true },
      _count: { id: true },
    }),
    listProductionAuditEvents({ page: 1, limit: 12 }),
  ]);

  const lotMap = new Map(lots.map((l) => [l.skuId, l._sum.availableQty ?? 0]));
  let totalStockAvailable = 0;
  const lowStockAlerts: Array<{
    skuId: string;
    skuCode: string;
    name: string;
    availableQty: number;
    reorderThreshold: number;
  }> = [];

  for (const sku of skus) {
    const qty = lotMap.get(sku.id) ?? 0;
    totalStockAvailable += qty;
    if (qty <= sku.reorderThreshold) {
      lowStockAlerts.push({
        skuId: sku.id,
        skuCode: sku.skuCode,
        name: sku.name,
        availableQty: qty,
        reorderThreshold: sku.reorderThreshold,
      });
    }
  }

  // Verification evidence strengths are reported separately; revoked/rejected cards are excluded from both.
  const todayCats = verifiedTodayCards.map(categorizeCard);
  const autoVerifiedToday = todayCats.filter((c) => c === "autoVerified").length;
  const operatorAttestedToday = todayCats.filter((c) => c === "operatorAttested").length;
  const producedToday = autoVerifiedToday + operatorAttestedToday;

  const connectedWorkstations = workstations.filter(
    (w) => w.status === "ACTIVE" && w.lastHeartbeatAt && w.lastHeartbeatAt >= onlineSince
  );

  const openOrderRevenueMinor = openOrders.reduce((acc, o) => acc + o.totalPriceMinor, 0);
  const openOrderCostMinor = openOrders.reduce((acc, o) => acc + o.totalCostMinor, 0);

  return {
    metrics: {
      dailyTarget: 100,
      awaitingEncoding,
      currentlyEncoding,
      awaitingQualityInspection: awaitingQc,
      producedToday, // completed production today = auto-verified + operator-attested (NOT hardware verification)
      autoVerifiedToday,
      operatorAttestedToday,
      totalProduced,
      failedProductionJobs: failedJobs,
      reconciliationRequired,
      availableStock: totalStockAvailable,
      lowStockAlertCount: lowStockAlerts.length,
      connectedWorkstationsCount: connectedWorkstations.length,
      totalWorkstationsCount: workstations.length,
      producedCostMinor: activeCardStats._sum.unitCostMinor ?? 0,
      openOrderRevenueMinor,
      openOrderCostMinor,
      projectedProfitMinor: openOrderRevenueMinor - openOrderCostMinor,
      currency: "GHS",
    },
    lowStockAlerts: lowStockAlerts.slice(0, 10),
    workstations: workstations.map((w) => ({
      ...w,
      online: Boolean(w.status === "ACTIVE" && w.lastHeartbeatAt && w.lastHeartbeatAt >= onlineSince),
      lastHeartbeatAt: w.lastHeartbeatAt?.toISOString() ?? null,
    })),
    recentActivity: recentAudit.items,
  };
}

export async function listProductionRoleAssignments() {
  const rows = await prisma.productionRoleAssignment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: { select: { id: true, name: true, email: true, role: true, status: true } },
    },
  });
  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function assignProductionRole(input: {
  targetUserId: string;
  operationalRole: ProductionOperationalRole;
  actorUserId: string;
  notes?: string | null;
}) {
  if (!PRODUCTION_OPERATIONAL_ROLES.includes(input.operationalRole)) {
    throw new ProductionHubError("DESTINATION_INVALID", "Invalid operational role.");
  }
  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true, role: true, email: true },
  });
  if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
    throw new ProductionHubError(
      "PERMISSION_DENIED",
      "Operational production roles can only be granted to ADMIN or SUPER_ADMIN accounts."
    );
  }
  const assignment = await prisma.productionRoleAssignment.upsert({
    where: {
      userId_operationalRole: {
        userId: user.id,
        operationalRole: input.operationalRole,
      },
    },
    update: {
      isActive: true,
      assignedByUserId: input.actorUserId,
      notes: input.notes ?? null,
    },
    create: {
      userId: user.id,
      operationalRole: input.operationalRole,
      assignedByUserId: input.actorUserId,
      notes: input.notes ?? null,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "ROLE_ASSIGNED",
    resultingState: input.operationalRole,
    summary: `Assigned operational role ${input.operationalRole} to ${user.email}`,
    meta: { targetUserId: user.id, operationalRole: input.operationalRole },
    mirrorPlatformAudit: true,
  });

  return assignment;
}
