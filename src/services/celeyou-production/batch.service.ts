import { randomUUID } from "node:crypto";
import { computeCardVerificationBreakdown } from "@/lib/celeyou-production/verification-metrics";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { assertJobTransition } from "@/lib/celeyou-production/state-machine";
import {
  assertApprovedProductionNfcUrl,
  buildApprovedPhysicalNfcUrl,
  generatePhysicalCardPublicToken,
  generateProductionSerialNumber,
} from "@/lib/celeyou-production/tokens";
import type { ProductionJobStatus, ProductionOrderSource } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

const JOB_LEASE_MS = 5 * 60 * 1000;

export async function listOrdersAndBatches(input: {
  page?: number | string | null;
  limit?: number | string | null;
  status?: string | null;
  batchId?: string | null;
  search?: string | null;
}) {
  await ensureProductionHubBaselineDefaults();
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const jobWhere: Prisma.ProductionJobWhereInput = {};
  if (input.status && input.status !== "all") jobWhere.status = input.status;
  if (input.batchId && input.batchId !== "all") jobWhere.batchId = input.batchId;
  const q = (input.search ?? "").trim();
  if (q) {
    jobWhere.OR = [
      { jobCode: { contains: q } },
      { digitalCard: { displayName: { contains: q } } },
      { digitalCard: { slug: { contains: q } } },
    ];
  }

  const [orders, batches, jobs, totalJobs] = await Promise.all([
    prisma.productionOrder.findMany({
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 30,
      include: {
        sku: { select: { id: true, skuCode: true, name: true } },
        _count: { select: { jobs: true, batches: true } },
      },
    }),
    prisma.productionBatch.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        order: { select: { id: true, orderNumber: true, customerName: true } },
        _count: { select: { jobs: true } },
      },
    }),
    prisma.productionJob.findMany({
      where: jobWhere,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      skip,
      take: limit,
      include: {
        order: { select: { id: true, orderNumber: true, sourceType: true } },
        batch: { select: { id: true, batchCode: true, name: true, status: true } },
        digitalCard: {
          select: { id: true, slug: true, displayName: true, company: true, isPublished: true },
        },
        physicalCard: {
          select: {
            id: true,
            publicToken: true,
            serialNumber: true,
            nfcDestinationUrl: true,
            encodingStatus: true,
            verificationStatus: true,
            qualityStatus: true,
            lifecycleStatus: true,
          },
        },
        claimedByWorkstation: { select: { id: true, code: true, name: true } },
        sku: { select: { id: true, skuCode: true, name: true } },
      },
    }),
    prisma.productionJob.count({ where: jobWhere }),
  ]);

  return {
    orders: orders.map((o) => ({
      ...o,
      targetDeliveryAt: o.targetDeliveryAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    })),
    batches: batches.map((b) => ({
      ...b,
      startedAt: b.startedAt?.toISOString() ?? null,
      completedAt: b.completedAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
    jobs: paginatedResult(
      jobs.map((j) => ({
        ...j,
        leaseExpiresAt: j.leaseExpiresAt?.toISOString() ?? null,
        startedAt: j.startedAt?.toISOString() ?? null,
        completedAt: j.completedAt?.toISOString() ?? null,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      })),
      totalJobs,
      page,
      limit
    ),
  };
}

export async function createProductionOrderWithJobs(input: {
  sourceType: ProductionOrderSource;
  customerName: string;
  customerEmail?: string | null;
  customerUserId?: string | null;
  organizationId?: string | null;
  skuId?: string | null;
  digitalCardIds: string[];
  priority?: number;
  notes?: string | null;
  createBatch?: boolean;
  batchName?: string | null;
  requireCardRemovalBetweenJobs?: boolean;
  qcSamplePercent?: number;
  actorUserId: string;
}) {
  await ensureProductionHubBaselineDefaults();
  if (!input.digitalCardIds.length) {
    throw new ProductionHubError("DESTINATION_INVALID", "Select at least one digital card.");
  }

  const cards = await prisma.digitalBusinessCard.findMany({
    where: { id: { in: input.digitalCardIds } },
    select: { id: true, userId: true, displayName: true, slug: true },
  });
  if (cards.length !== input.digitalCardIds.length) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "One or more digital cards do not exist.");
  }

  const sku = input.skuId
    ? await prisma.productSku.findUnique({ where: { id: input.skuId } })
    : await prisma.productSku.findFirst({ where: { isActive: true }, orderBy: { createdAt: "asc" } });
  const unitCostMinor = sku?.unitCostMinor ?? 0;
  const retailMinor = sku?.retailPriceMinor ?? 0;

  const orderNumber = `ORD-${new Date().getFullYear()}-${randomUUID().slice(0, 6).toUpperCase()}`;

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.productionOrder.create({
      data: {
        orderNumber,
        sourceType: input.sourceType,
        organizationId: input.organizationId ?? null,
        customerUserId: input.customerUserId ?? cards[0]?.userId ?? null,
        customerName: input.customerName.trim(),
        customerEmail: input.customerEmail?.trim() || null,
        skuId: sku?.id ?? null,
        quantity: cards.length,
        priority: input.priority ?? 50,
        status: "QUEUED",
        notes: input.notes?.trim() || null,
        unitCostMinor,
        totalCostMinor: unitCostMinor * cards.length,
        totalPriceMinor: retailMinor * cards.length,
        currency: sku?.currency ?? "GHS",
        createdByUserId: input.actorUserId,
      },
    });

    const batch =
      input.createBatch !== false && (cards.length > 1 || input.batchName)
        ? await tx.productionBatch.create({
            data: {
              batchCode: `BAT-${randomUUID().slice(0, 8).toUpperCase()}`,
              orderId: order.id,
              name: input.batchName?.trim() || `${input.customerName} Batch`,
              status: "READY",
              totalJobs: cards.length,
              qcSamplePolicy: (input.qcSamplePercent ?? 100) < 100 ? "SAMPLE" : "ALL",
              qcSamplePercent: input.qcSamplePercent ?? 100,
              requireCardRemovalBetweenJobs: input.requireCardRemovalBetweenJobs ?? true,
              createdByUserId: input.actorUserId,
            },
          })
        : null;

    const jobs = [];
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i]!;
      const publicToken = generatePhysicalCardPublicToken();
      const targetUrl = assertApprovedProductionNfcUrl(buildApprovedPhysicalNfcUrl(publicToken));
      const physicalCard = await tx.physicalCard.create({
        data: {
          publicToken,
          serialNumber: generateProductionSerialNumber(),
          digitalCardId: card.id,
          customerUserId: card.userId,
          organizationId: input.organizationId ?? null,
          skuId: sku?.id ?? null,
          productionOrderId: order.id,
          productionBatchId: batch?.id ?? null,
          nfcDestinationUrl: targetUrl,
          printedQrDestinationUrl: targetUrl,
          encodingStatus: "NOT_STARTED",
          verificationStatus: "UNVERIFIED",
          qualityStatus: "PENDING",
          lifecycleStatus: "RESERVED",
          unitCostMinor,
          currency: sku?.currency ?? "GHS",
        },
      });

      const job = await tx.productionJob.create({
        data: {
          jobCode: `JOB-${randomUUID().slice(0, 8).toUpperCase()}`,
          orderId: order.id,
          batchId: batch?.id ?? null,
          customerUserId: card.userId,
          digitalCardId: card.id,
          physicalCardId: physicalCard.id,
          skuId: sku?.id ?? null,
          priority: input.priority ?? 50,
          status: "QUEUED",
          targetNfcUrl: targetUrl,
          instructions: input.notes?.trim() || null,
        },
      });
      jobs.push(job);
    }

    return { order, batch, jobs };
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    orderId: result.order.id,
    batchId: result.batch?.id ?? null,
    operationType: "PRODUCTION_ORDER_CREATED",
    resultingState: "QUEUED",
    summary: `Created order ${result.order.orderNumber} with ${result.jobs.length} production job(s).`,
    mirrorPlatformAudit: true,
  });

  return result;
}

/**
 * Corporate CSV import (§16): accepts lines with `digitalCardIdOrSlug,instructions`.
 * Rejects invalid/missing digital cards cleanly without partial silent failures.
 */
export async function importBatchFromCsv(input: {
  batchName: string;
  customerName: string;
  sourceType?: ProductionOrderSource;
  skuId?: string | null;
  csvText: string;
  requireCardRemovalBetweenJobs?: boolean;
  actorUserId: string;
}) {
  const lines = input.csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new ProductionHubError("DESTINATION_INVALID", "CSV input is empty.");
  }

  const parsedRows: Array<{ line: number; ref: string; notes: string | null }> = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    if (i === 0 && /^(digitalcard|slug|card_id|id)$/i.test(cols[0] ?? "")) continue;
    if (!cols[0]) continue;
    parsedRows.push({ line: i + 1, ref: cols[0]!, notes: cols[1] || null });
  }

  if (parsedRows.length === 0 || parsedRows.length > 500) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "CSV must contain between 1 and 500 card references per batch import."
    );
  }

  const refs = parsedRows.map((r) => r.ref);
  const foundCards = await prisma.digitalBusinessCard.findMany({
    where: { OR: [{ id: { in: refs } }, { slug: { in: refs } }] },
    select: { id: true, slug: true },
  });
  const refMap = new Map<string, string>();
  for (const c of foundCards) {
    refMap.set(c.id, c.id);
    refMap.set(c.slug, c.id);
  }

  const missingRefs = parsedRows.filter((r) => !refMap.has(r.ref));
  if (missingRefs.length > 0) {
    throw new ProductionHubError(
      "DESTINATION_UNAVAILABLE",
      `CSV references unknown digital card(s) at lines: ${missingRefs
        .slice(0, 10)
        .map((m) => `${m.line} (${m.ref})`)
        .join(", ")}`
    );
  }

  const orderedCardIds = parsedRows.map((r) => refMap.get(r.ref)!);
  const uniqueCardIds = new Set(orderedCardIds);
  if (uniqueCardIds.size !== orderedCardIds.length) {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      "Duplicate digital card references detected in CSV batch import."
    );
  }

  return createProductionOrderWithJobs({
    sourceType: input.sourceType ?? "CORPORATE",
    customerName: input.customerName,
    skuId: input.skuId ?? null,
    digitalCardIds: orderedCardIds,
    createBatch: true,
    batchName: input.batchName,
    requireCardRemovalBetweenJobs: input.requireCardRemovalBetweenJobs ?? true,
    actorUserId: input.actorUserId,
  });
}

/**
 * Concurrency-safe batch/queue job claiming + Mandatory Scenario #27
 * (card-removal interlock before advancing to the next batch job).
 */
export async function claimNextJobForWorkstation(input: {
  workstationId: string;
  batchId?: string | null;
  operatorUserId: string;
  previousCardRemovedConfirmed: boolean;
}) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + JOB_LEASE_MS);

  const ws = await prisma.productionWorkstation.findUnique({
    where: { id: input.workstationId },
  });
  if (!ws || ws.status !== "ACTIVE") {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Active paired workstation required to claim a production job."
    );
  }

  const claimed = await prisma.$transaction(async (tx) => {
    if (input.batchId) {
      const batch = await tx.productionBatch.findUnique({ where: { id: input.batchId } });
      if (!batch) {
        throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Batch not found.");
      }
      if (batch.status === "PAUSED" || batch.status === "CANCELLED" || batch.status === "COMPLETED") {
        throw new ProductionHubError(
          "PRODUCTION_JOB_CONFLICT",
          `Cannot claim job: batch ${batch.batchCode} is ${batch.status}.`
        );
      }

      // Check if this workstation already holds a live active job or hasn't removed the previous card
      const priorWorkstationJob = await tx.productionJob.findFirst({
        where: {
          batchId: batch.id,
          claimedByWorkstationId: input.workstationId,
          status: { in: ["CLAIMED", "ENCODING", "AWAITING_VERIFICATION"] },
        },
      });

      if (priorWorkstationJob) {
        throw new ProductionHubError(
          "PRODUCTION_JOB_CONFLICT",
          `Workstation already holds active job ${priorWorkstationJob.jobCode}. Complete or release it before claiming the next job.`
        );
      }

      if (batch.requireCardRemovalBetweenJobs && batch.activeJobId && !input.previousCardRemovedConfirmed) {
        throw new ProductionHubError(
          "PRODUCTION_JOB_CONFLICT",
          "Card-removal interlock: confirm the previous physical card was removed from the reader before advancing to the next batch card."
        );
      }
    }

    const candidate = await tx.productionJob.findFirst({
      where: {
        ...(input.batchId ? { batchId: input.batchId } : {}),
        status: { in: ["QUEUED", "AWAITING_ENCODING", "ARTWORK_APPROVED"] },
        OR: [{ claimedByWorkstationId: null }, { leaseExpiresAt: { lt: now } }],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    });

    if (!candidate) {
      return null;
    }

    assertJobTransition(candidate.status as ProductionJobStatus, "CLAIMED");

    // Atomic conditional update ensures two concurrent workstations never win the same job
    const updated = await tx.productionJob.updateMany({
      where: {
        id: candidate.id,
        status: candidate.status,
        OR: [{ claimedByWorkstationId: null }, { leaseExpiresAt: { lt: now } }],
      },
      data: {
        status: "CLAIMED",
        claimedByWorkstationId: input.workstationId,
        assignedOperatorId: input.operatorUserId,
        leaseExpiresAt: leaseUntil,
        startedAt: candidate.startedAt ?? now,
      },
    });

    if (updated.count !== 1) {
      throw new ProductionHubError(
        "PRODUCTION_JOB_CONFLICT",
        "Job was concurrently claimed by another workstation. Retry to fetch next job."
      );
    }

    if (input.batchId) {
      await tx.productionBatch.update({
        where: { id: input.batchId },
        data: {
          status: "IN_PROGRESS",
          activeJobId: candidate.id,
          startedAt: now,
        },
      });
    }

    return tx.productionJob.findUniqueOrThrow({
      where: { id: candidate.id },
      include: {
        digitalCard: { select: { id: true, slug: true, displayName: true, company: true } },
        physicalCard: true,
      },
    });
  });

  if (claimed) {
    await recordProductionAuditEvent({
      operatorUserId: input.operatorUserId,
      workstationId: input.workstationId,
      jobId: claimed.id,
      batchId: claimed.batchId,
      physicalCardId: claimed.physicalCardId,
      operationType: "BATCH_JOB_CLAIMED",
      resultingState: "CLAIMED",
      summary: `Workstation ${ws.code} claimed job ${claimed.jobCode} (cardRemovalConfirmed=${input.previousCardRemovedConfirmed}).`,
    });
  }

  return claimed;
}

export async function updateBatchState(input: {
  batchId: string;
  action: "PAUSE" | "RESUME" | "COMPLETE" | "RETRY_FAILED";
  actorUserId: string;
}) {
  const batch = await prisma.productionBatch.findUnique({
    where: { id: input.batchId },
    include: { jobs: true },
  });
  if (!batch) {
    throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Batch not found.");
  }

  if (input.action === "PAUSE") {
    const updated = await prisma.productionBatch.update({
      where: { id: batch.id },
      data: { status: "PAUSED" },
    });
    await recordProductionAuditEvent({
      operatorUserId: input.actorUserId,
      batchId: batch.id,
      operationType: "BATCH_PAUSED",
      previousState: batch.status,
      resultingState: "PAUSED",
      summary: `Paused batch ${batch.batchCode}.`,
    });
    return updated;
  }

  if (input.action === "RESUME") {
    const updated = await prisma.productionBatch.update({
      where: { id: batch.id },
      data: { status: "IN_PROGRESS" },
    });
    await recordProductionAuditEvent({
      operatorUserId: input.actorUserId,
      batchId: batch.id,
      operationType: "BATCH_RESUMED",
      previousState: batch.status,
      resultingState: "IN_PROGRESS",
      summary: `Resumed batch ${batch.batchCode}.`,
    });
    return updated;
  }

  if (input.action === "RETRY_FAILED") {
    const failedJobs = batch.jobs.filter((j) => j.status === "FAILED");
    await prisma.$transaction(async (tx) => {
      for (const fj of failedJobs) {
        assertJobTransition("FAILED", "QUEUED");
        await tx.productionJob.update({
          where: { id: fj.id },
          data: {
            status: "QUEUED",
            claimedByWorkstationId: null,
            leaseExpiresAt: null,
            lastErrorCode: null,
            lastErrorMessage: null,
          },
        });
      }
      await tx.productionBatch.update({
        where: { id: batch.id },
        data: { status: "READY", failedJobs: 0 },
      });
    });

    await recordProductionAuditEvent({
      operatorUserId: input.actorUserId,
      batchId: batch.id,
      operationType: "BATCH_RETRY_FAILED",
      resultingState: "READY",
      summary: `Re-queued ${failedJobs.length} failed job(s) in batch ${batch.batchCode}.`,
    });
    return prisma.productionBatch.findUniqueOrThrow({ where: { id: batch.id } });
  }

  // COMPLETE
  const completedCount = batch.jobs.filter((j) =>
    ["VERIFIED", "QUALITY_APPROVED", "PACKAGED", "DISPATCHED", "DELIVERED", "COMPLETED"].includes(j.status)
  ).length;
  const failedCount = batch.jobs.filter((j) =>
    ["FAILED", "QUARANTINED"].includes(j.status)
  ).length;
  const updated = await prisma.productionBatch.update({
    where: { id: batch.id },
    data: {
      status: "COMPLETED",
      completedJobs: completedCount,
      failedJobs: failedCount,
      completedAt: new Date(),
    },
  });
  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    batchId: batch.id,
    operationType: "BATCH_COMPLETED",
    previousState: batch.status,
    resultingState: "COMPLETED",
    summary: `Completed batch ${batch.batchCode}: ${completedCount} succeeded, ${failedCount} failed/quarantined.`,
  });
  return updated;
}

export async function getBatchCompletionReport(batchId: string) {
  const batch = await prisma.productionBatch.findUnique({
    where: { id: batchId },
    include: {
      order: true,
      jobs: {
        include: {
          digitalCard: { select: { slug: true, displayName: true } },
          physicalCard: {
            select: {
              serialNumber: true,
              publicToken: true,
              encodingStatus: true,
              verificationStatus: true,
              qualityStatus: true,
              lifecycleStatus: true,
              revokedAt: true,
              adapterUsed: true,
            },
          },
        },
      },
    },
  });
  if (!batch) {
    throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Batch not found.");
  }

  const counts = batch.jobs.reduce<Record<string, number>>((acc, j) => {
    acc[j.status] = (acc[j.status] ?? 0) + 1;
    return acc;
  }, {});

  return {
    batch,
    statusBreakdown: counts,
    // Auto-verified (hardware read-back) and operator-attested are reported separately; never merged into "verified".
    verification: computeCardVerificationBreakdown(
      batch.jobs.flatMap((j) => (j.physicalCard ? [j.physicalCard] : []))
    ),
    jobsWithoutPhysicalCard: batch.jobs.filter((j) => !j.physicalCard).length,
    quarantinedOrFailedCount: batch.jobs.filter(
      (j) => j.status === "FAILED" || j.status === "QUARANTINED"
    ).length,
  };
}
