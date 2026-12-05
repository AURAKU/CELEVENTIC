import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { parsePaginationInput, paginatedResult, ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { redactSensitiveDiagnosticData } from "@/lib/celeyou-production/errors";

type Db = Prisma.TransactionClient | typeof prisma;

export type ProductionAuditInput = {
  correlationId?: string;
  operatorUserId?: string | null;
  workstationId?: string | null;
  deviceId?: string | null;
  physicalCardId?: string | null;
  jobId?: string | null;
  orderId?: string | null;
  batchId?: string | null;
  operationType: string;
  previousState?: string | null;
  resultingState?: string | null;
  authorizationResult?: "ALLOWED" | "DENIED";
  verificationResult?: string | null;
  errorCode?: string | null;
  adapterVersion?: string | null;
  summary: string;
  meta?: Record<string, unknown>;
  mirrorPlatformAudit?: boolean;
};

/**
 * Append-only production audit event logger.
 * Unlike legacy non-blocking logs, failures here propagate if inside a critical transaction.
 */
export async function recordProductionAuditEvent(
  input: ProductionAuditInput,
  db: Db = prisma
) {
  const correlationId = input.correlationId || randomUUID();
  const safeMeta = redactSensitiveDiagnosticData(input.meta ?? {});
  const row = await db.productionAuditEvent.create({
    data: {
      correlationId,
      operatorUserId: input.operatorUserId ?? null,
      workstationId: input.workstationId ?? null,
      deviceId: input.deviceId ?? null,
      physicalCardId: input.physicalCardId ?? null,
      jobId: input.jobId ?? null,
      orderId: input.orderId ?? null,
      batchId: input.batchId ?? null,
      operationType: input.operationType,
      previousState: input.previousState ?? null,
      resultingState: input.resultingState ?? null,
      authorizationResult: input.authorizationResult ?? "ALLOWED",
      verificationResult: input.verificationResult ?? null,
      errorCode: input.errorCode ?? null,
      adapterVersion: input.adapterVersion ?? null,
      summary: input.summary,
      metaJson: JSON.stringify(safeMeta),
    },
  });

  if (input.mirrorPlatformAudit && db === prisma) {
    await createAuditLog({
      userId: input.operatorUserId ?? undefined,
      action: "UPDATE",
      entity: "celeyou_production",
      entityId: input.physicalCardId || input.jobId || input.orderId || row.id,
      details: {
        correlationId,
        operationType: input.operationType,
        summary: input.summary,
        resultingState: input.resultingState,
      },
    });
  }

  return row;
}

export async function listProductionAuditEvents(input: {
  page?: number | string | null;
  limit?: number | string | null;
  operationType?: string | null;
  physicalCardId?: string | null;
  operatorUserId?: string | null;
  correlationId?: string | null;
  search?: string | null;
}) {
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );
  const where: Prisma.ProductionAuditEventWhereInput = {};
  if (input.operationType && input.operationType !== "all") {
    where.operationType = input.operationType;
  }
  if (input.physicalCardId) where.physicalCardId = input.physicalCardId;
  if (input.operatorUserId) where.operatorUserId = input.operatorUserId;
  if (input.correlationId) where.correlationId = input.correlationId;
  const q = (input.search ?? "").trim();
  if (q) {
    where.OR = [
      { summary: { contains: q } },
      { correlationId: { contains: q } },
      { operationType: { contains: q } },
      { errorCode: { contains: q } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.productionAuditEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        operatorUser: { select: { id: true, name: true, email: true } },
        workstation: { select: { id: true, code: true, name: true } },
        physicalCard: { select: { id: true, serialNumber: true, publicToken: true } },
      },
    }),
    prisma.productionAuditEvent.count({ where }),
  ]);

  return paginatedResult(
    rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    limit
  );
}
