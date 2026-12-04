import { prisma } from "@/lib/prisma";

export async function getProductionAnalytics(input: {
  fromIso?: string | null;
  toIso?: string | null;
  includeSimulated?: boolean;
}) {
  const now = new Date();
  const from = input.fromIso
    ? new Date(input.fromIso)
    : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const to = input.toIso ? new Date(input.toIso) : now;

  const simFilter = input.includeSimulated ? {} : { isSimulatedData: false };

  const [
    cards,
    operations,
    jobs,
    orders,
    claims,
    dispatches,
    inventoryConsumed,
    workstations,
  ] = await Promise.all([
    prisma.physicalCard.findMany({
      where: {
        ...simFilter,
        createdAt: { gte: from, lte: to },
      },
      select: {
        id: true,
        encodingStatus: true,
        verificationStatus: true,
        qualityStatus: true,
        lifecycleStatus: true,
        unitCostMinor: true,
        currency: true,
        isSimulatedData: true,
        productionOperatorId: true,
        workstationId: true,
        deviceModel: true,
        encodedAt: true,
        verifiedAt: true,
        createdAt: true,
      },
    }),
    prisma.encodingOperation.findMany({
      where: {
        startedAt: { gte: from, lte: to },
        physicalCard: simFilter,
      },
      select: {
        id: true,
        status: true,
        adapterType: true,
        operatorUserId: true,
        workstationId: true,
        startedAt: true,
        finishedAt: true,
        errorCode: true,
      },
    }),
    prisma.productionJob.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
      },
    }),
    prisma.productionOrder.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: {
        id: true,
        totalCostMinor: true,
        totalPriceMinor: true,
        currency: true,
        quantity: true,
      },
    }),
    prisma.warrantyClaim.findMany({
      where: { openedAt: { gte: from, lte: to } },
      select: { id: true, claimType: true, status: true },
    }),
    prisma.dispatchRecord.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: { id: true, status: true, packagedAt: true, dispatchedAt: true, deliveredAt: true },
    }),
    prisma.inventoryMovement.aggregate({
      where: {
        movementType: "CONSUME",
        createdAt: { gte: from, lte: to },
      },
      _sum: { quantityDelta: true },
    }),
    prisma.productionWorkstation.findMany({
      select: { id: true, code: true, name: true, status: true },
    }),
  ]);

  const totalCards = cards.length;
  const verifiedCards = cards.filter(
    (c) =>
      c.verificationStatus === "AUTO_VERIFIED" ||
      c.verificationStatus === "OPERATOR_ATTESTED"
  ).length;
  // Machine read-back and human attestation are different strengths of evidence; never merge them silently.
  const autoVerifiedCards = cards.filter((c) => c.verificationStatus === "AUTO_VERIFIED").length;
  const operatorAttestedCards = cards.filter((c) => c.verificationStatus === "OPERATOR_ATTESTED").length;
  const verificationFailedCards = cards.filter((c) => c.verificationStatus === "VERIFICATION_FAILED").length;
  const defectiveCards = cards.filter(
    (c) => c.qualityStatus === "QUARANTINED" || c.lifecycleStatus === "DEFECTIVE"
  ).length;

  const totalOps = operations.length;
  const succeededOps = operations.filter((o) => o.status === "SUCCEEDED").length;
  const failedOps = operations.filter(
    (o) => o.status === "FAILED" || o.status === "RECONCILIATION_REQUIRED"
  ).length;

  const encodingDurationsMs = operations
    .filter((o) => o.finishedAt)
    .map((o) => o.finishedAt!.getTime() - o.startedAt.getTime())
    .filter((ms) => ms >= 0);

  const avgEncodingMs = encodingDurationsMs.length
    ? Math.round(encodingDurationsMs.reduce((a, b) => a + b, 0) / encodingDurationsMs.length)
    : 0;

  const prodDurationsMs = jobs
    .filter((j) => j.startedAt && j.completedAt)
    .map((j) => j.completedAt!.getTime() - j.startedAt!.getTime())
    .filter((ms) => ms >= 0);

  const avgProductionMs = prodDurationsMs.length
    ? Math.round(prodDurationsMs.reduce((a, b) => a + b, 0) / prodDurationsMs.length)
    : 0;

  // Daily throughput buckets
  const dailyMap = new Map<string, { date: string; produced: number; verified: number; failedOps: number }>();
  for (const c of cards) {
    const day = c.createdAt.toISOString().slice(0, 10);
    const cur = dailyMap.get(day) ?? { date: day, produced: 0, verified: 0, failedOps: 0 };
    cur.produced += 1;
    if (
      c.verificationStatus === "AUTO_VERIFIED" ||
      c.verificationStatus === "OPERATOR_ATTESTED"
    ) {
      cur.verified += 1;
    }
    dailyMap.set(day, cur);
  }
  for (const o of operations) {
    if (o.status === "FAILED" || o.status === "RECONCILIATION_REQUIRED") {
      const day = o.startedAt.toISOString().slice(0, 10);
      const cur = dailyMap.get(day) ?? { date: day, produced: 0, verified: 0, failedOps: 0 };
      cur.failedOps += 1;
      dailyMap.set(day, cur);
    }
  }

  // Workstation utilization
  const wsMap = new Map<string, number>();
  for (const o of operations) {
    if (o.workstationId) wsMap.set(o.workstationId, (wsMap.get(o.workstationId) ?? 0) + 1);
  }
  const workstationUtilization = workstations.map((ws) => ({
    workstationId: ws.id,
    code: ws.code,
    name: ws.name,
    status: ws.status,
    operationsCount: wsMap.get(ws.id) ?? 0,
  }));

  // Operator productivity
  const opMap = new Map<string, { operatorUserId: string; ops: number; succeeded: number }>();
  for (const o of operations) {
    if (!o.operatorUserId) continue;
    const cur = opMap.get(o.operatorUserId) ?? {
      operatorUserId: o.operatorUserId,
      ops: 0,
      succeeded: 0,
    };
    cur.ops += 1;
    if (o.status === "SUCCEEDED") cur.succeeded += 1;
    opMap.set(o.operatorUserId, cur);
  }

  // Financials (integer minor units)
  const totalCostMinor = orders.reduce((s, o) => s + o.totalCostMinor, 0);
  const totalRevenueMinor = orders.reduce((s, o) => s + o.totalPriceMinor, 0);
  const grossProfitMinor = totalRevenueMinor - totalCostMinor;

  const warrantyCount = claims.length;
  const replacementCount = claims.filter((c) => c.status === "REPLACED").length;

  return {
    window: { fromIso: from.toISOString(), toIso: to.toISOString() },
    dataScope: input.includeSimulated ? "INCLUDES_SIMULATED_TEST_RECORDS" : "REAL_PRODUCTION_ONLY",
    summary: {
      totalPhysicalCards: totalCards,
      verifiedCards,
      autoVerifiedCards,
      operatorAttestedCards,
      verificationFailedCards,
      defectiveOrQuarantinedCards: defectiveCards,
      defectiveRatePct: totalCards > 0 ? Number(((defectiveCards / totalCards) * 100).toFixed(2)) : 0,
      totalEncodingOperations: totalOps,
      encodingSuccessRatePct:
        totalOps > 0 ? Number(((succeededOps / totalOps) * 100).toFixed(2)) : 0,
      verificationFailureRatePct:
        totalOps > 0 ? Number(((failedOps / totalOps) * 100).toFixed(2)) : 0,
      avgEncodingMs,
      avgProductionMs,
      inventoryConsumedUnits: Math.abs(inventoryConsumed._sum.quantityDelta ?? 0),
      dispatchedCount: dispatches.filter(
        (d) => d.status === "DISPATCHED" || d.status === "DELIVERED"
      ).length,
      deliveredCount: dispatches.filter((d) => d.status === "DELIVERED").length,
      warrantyClaimsCount: warrantyCount,
      replacementCount,
      replacementRatePct:
        totalCards > 0 ? Number(((replacementCount / totalCards) * 100).toFixed(2)) : 0,
    },
    financials: {
      currency: orders[0]?.currency ?? "GHS",
      totalCostMinor,
      totalRevenueMinor,
      grossProfitMinor,
    },
    dailySeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    workstationUtilization,
    operatorProductivity: Array.from(opMap.values()),
  };
}
