import { prisma } from "@/lib/prisma";
import {
  categorizeCard,
  classifyOperation,
  computeCardVerificationBreakdown,
  computeOperationMetrics,
} from "@/lib/celeyou-production/verification-metrics";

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
        revokedAt: true,
        adapterUsed: true,
      },
    }),
    prisma.encodingOperation.findMany({
      where: {
        startedAt: { gte: from, lte: to },
        physicalCard: simFilter,
      },
      select: {
        id: true,
        physicalCardId: true,
        operationType: true,
        reconciliationNotes: true,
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
  // One shared classifier (see verification-metrics.ts): every card is in exactly one category, so the pieces always
  // reconcile with the card total and auto / attested evidence can never be merged.
  const verification = computeCardVerificationBreakdown(cards);
  const defectiveCards = cards.filter(
    (c) => c.qualityStatus === "QUARANTINED" || c.lifecycleStatus === "DEFECTIVE"
  ).length;

  const opMetrics = computeOperationMetrics(operations);

  const prodDurationsMs = jobs
    .filter((j) => j.startedAt && j.completedAt)
    .map((j) => j.completedAt!.getTime() - j.startedAt!.getTime())
    .filter((ms) => ms >= 0);

  const avgProductionMs = prodDurationsMs.length
    ? Math.round(prodDurationsMs.reduce((a, b) => a + b, 0) / prodDurationsMs.length)
    : 0;

  // Daily throughput buckets (card creation day). Auto-verified and operator-attested are separate series.
  type Day = {
    date: string;
    produced: number;
    autoVerified: number;
    operatorAttested: number;
    completedProduction: number;
    verificationFailed: number;
    failedOps: number;
  };
  const emptyDay = (date: string): Day => ({
    date,
    produced: 0,
    autoVerified: 0,
    operatorAttested: 0,
    completedProduction: 0,
    verificationFailed: 0,
    failedOps: 0,
  });
  const dailyMap = new Map<string, Day>();
  for (const c of cards) {
    const day = c.createdAt.toISOString().slice(0, 10);
    const cur = dailyMap.get(day) ?? emptyDay(day);
    cur.produced += 1;
    const cat = categorizeCard(c);
    if (cat === "autoVerified") cur.autoVerified += 1;
    if (cat === "operatorAttested") cur.operatorAttested += 1;
    if (cat === "autoVerified" || cat === "operatorAttested") cur.completedProduction += 1;
    if (cat === "verificationFailed") cur.verificationFailed += 1;
    dailyMap.set(day, cur);
  }
  for (const o of operations) {
    if (classifyOperation(o) === "HARDWARE" && (o.status === "FAILED" || o.status === "RECONCILIATION_REQUIRED")) {
      const day = o.startedAt.toISOString().slice(0, 10);
      const cur = dailyMap.get(day) ?? emptyDay(day);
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

  // Operator productivity: hardware successes and manual attestations are reported separately.
  const opMap = new Map<
    string,
    { operatorUserId: string; ops: number; succeeded: number; hardwareSucceeded: number; manualAttestations: number }
  >();
  for (const o of operations) {
    if (!o.operatorUserId) continue;
    const cur = opMap.get(o.operatorUserId) ?? {
      operatorUserId: o.operatorUserId,
      ops: 0,
      succeeded: 0,
      hardwareSucceeded: 0,
      manualAttestations: 0,
    };
    const kind = classifyOperation(o);
    cur.ops += 1;
    if (o.status === "SUCCEEDED") cur.succeeded += 1;
    if (kind === "HARDWARE" && o.status === "SUCCEEDED") cur.hardwareSucceeded += 1;
    if (kind === "MANUAL_ATTESTATION") cur.manualAttestations += 1;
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
      // Mutually exclusive categories that always sum to totalPhysicalCards.
      autoVerifiedCards: verification.autoVerified,
      operatorAttestedCards: verification.operatorAttested,
      verificationPendingCards: verification.verificationPending,
      verificationFailedCards: verification.verificationFailed,
      encodingFailedCards: verification.encodingFailed,
      revokedOrRejectedCards: verification.revokedOrRejected,
      // Combined metric: explicitly NOT automatic hardware verification.
      completedProductionCards: verification.completedProduction,
      completedProductionLabel: verification.completedProductionLabel,
      defectiveOrQuarantinedCards: defectiveCards,
      defectiveRatePct: totalCards > 0 ? Number(((defectiveCards / totalCards) * 100).toFixed(2)) : 0,
      totalEncodingOperations: opMetrics.totalOperations,
      hardwareEncodingAttempts: opMetrics.hardwareEncodingAttempts,
      manualAttestationOperations: opMetrics.manualAttestationOperations,
      operatorReconciledOperations: opMetrics.operatorReconciledOperations,
      // Hardware encoding only, per distinct card (retries do not dilute it; attestations are not counted).
      encodingSuccessRatePct: opMetrics.percentages.hardwareEncodingSuccessPctOfCardsAttempted.value ?? 0,
      // Cards whose verification was attempted and did not match, over cards that reached a verification outcome.
      verificationFailureRatePct: verification.percentages.verificationFailurePctOfVerificationAttempted.value ?? 0,
      avgEncodingMs: opMetrics.avgEncodingMs,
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
    verification,
    operations: opMetrics,
    reportVersion: 2,
    metricDefinitions: {
      autoVerifiedCards: "Cards verified by an independent hardware read-back from a supported reader (AUTO_VERIFIED backed by a hardware adapter).",
      operatorAttestedCards: "Cards a person attests were checked (manual tap, reconciliation). Human evidence; NEVER counted as automatic verification.",
      completedProductionCards: "autoVerifiedCards + operatorAttestedCards. A production-completion metric, NOT automatic hardware verification.",
      encodingSuccessRatePct: "Distinct cards with a successful HARDWARE encoding / distinct cards with a hardware encoding attempt. Manual attestations and operator reconciliations are excluded; retries do not change the denominator.",
      verificationFailureRatePct: "verificationFailedCards / (completedProductionCards + verificationFailedCards).",
      revokedOrRejectedCards: "Revoked, lost/stolen/defective/replaced/retired, or QC failed/quarantined cards. Excluded from every verified/attested count; prior verification is kept in verification.revokedOrRejectedPriorVerification.",
      categories: "autoVerified + operatorAttested + verificationPending + verificationFailed + encodingFailed + revokedOrRejected = totalPhysicalCards (each card is in exactly one).",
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
