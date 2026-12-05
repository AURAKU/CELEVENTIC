import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { assertCardCanBeMarkedProduced } from "@/lib/celeyou-production/state-machine";
import type { EncodingStatus, VerificationStatus } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";

export type QualityChecklistInput = {
  correctCustomer: boolean;
  correctDigitalCard: boolean;
  correctPhysicalProduct: boolean;
  correctFrontArtwork: boolean;
  correctBackArtwork: boolean;
  correctCustomerPhoto: boolean;
  correctPrintedName: boolean;
  correctBranding: boolean;
  correctQrDestination: boolean;
  correctNfcDestination: boolean;
  nfcReadbackVerified: boolean;
  publicUrlReachable: boolean;
  physicalConditionOk: boolean;
  packagingConditionOk: boolean;
};

export async function listQualityQueueAndInspections(input: {
  page?: number | string | null;
  limit?: number | string | null;
  result?: string | null;
}) {
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const where = input.result && input.result !== "all" ? { overallResult: input.result } : {};

  const [awaitingQcCards, inspections, totalInspections] = await Promise.all([
    prisma.physicalCard.findMany({
      where: {
        qualityStatus: { in: ["PENDING", "QUARANTINED"] },
        lifecycleStatus: { notIn: ["RETIRED", "REPLACED"] },
      },
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: {
        digitalCard: { select: { id: true, slug: true, displayName: true, company: true } },
        customerUser: { select: { id: true, name: true, email: true } },
        sku: { select: { id: true, skuCode: true, name: true } },
      },
    }),
    prisma.qualityInspection.findMany({
      where,
      orderBy: { inspectedAt: "desc" },
      skip,
      take: limit,
      include: {
        physicalCard: {
          select: { id: true, serialNumber: true, publicToken: true, qualityStatus: true },
        },
        inspectorUser: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.qualityInspection.count({ where }),
  ]);

  return {
    awaitingQcCards: awaitingQcCards.map((c) => ({
      ...c,
      encodedAt: c.encodedAt?.toISOString() ?? null,
      verifiedAt: c.verifiedAt?.toISOString() ?? null,
      updatedAt: c.updatedAt.toISOString(),
    })),
    inspections: paginatedResult(
      inspections.map((i) => ({
        ...i,
        checklist: (() => {
          try {
            return JSON.parse(i.checklistJson) as Partial<QualityChecklistInput>;
          } catch {
            return {};
          }
        })(),
        inspectedAt: i.inspectedAt.toISOString(),
      })),
      totalInspections,
      page,
      limit
    ),
  };
}

export async function submitQualityInspection(input: {
  physicalCardId: string;
  jobId?: string | null;
  inspectorUserId: string;
  checklist: QualityChecklistInput;
  iphoneNfcTested?: boolean;
  iphoneNfcPassed?: boolean | null;
  androidNfcTested?: boolean;
  androidNfcPassed?: boolean | null;
  iphoneQrTested?: boolean;
  iphoneQrPassed?: boolean | null;
  androidQrTested?: boolean;
  androidQrPassed?: boolean | null;
  overallResult: "PASSED" | "FAILED" | "QUARANTINED";
  quarantineReason?: string | null;
  notes?: string | null;
  evidenceUrl?: string | null;
}) {
  const card = await prisma.physicalCard.findUnique({ where: { id: input.physicalCardId } });
  if (!card) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.");
  }

  // Enforce smartphone check truthfulness: passed flag cannot be true if not actually tested
  if (
    (input.iphoneNfcPassed === true && !input.iphoneNfcTested) ||
    (input.androidNfcPassed === true && !input.androidNfcTested) ||
    (input.iphoneQrPassed === true && !input.iphoneQrTested) ||
    (input.androidQrPassed === true && !input.androidQrTested)
  ) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Smartphone tap/scan checks cannot be marked passed unless explicitly marked as physically tested."
    );
  }

  if (input.overallResult === "PASSED") {
    // Must pass NFC readback verification gate before QC PASSED
    assertCardCanBeMarkedProduced({
      encodingStatus: card.encodingStatus as EncodingStatus,
      verificationStatus: card.verificationStatus as VerificationStatus,
    });

    const failedItems = Object.entries(input.checklist)
      .filter(([, ok]) => !ok)
      .map(([k]) => k);
    if (failedItems.length > 0) {
      throw new ProductionHubError(
        "PRODUCTION_JOB_CONFLICT",
        `Cannot approve QC PASSED while checklist items failed: ${failedItems.join(", ")}`
      );
    }
  } else if (!input.quarantineReason?.trim() && !input.notes?.trim()) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Failed or quarantined QC inspections must include a clear quarantine reason or notes."
    );
  }

  const inspection = await prisma.$transaction(async (tx) => {
    const record = await tx.qualityInspection.create({
      data: {
        physicalCardId: card.id,
        jobId: input.jobId ?? null,
        inspectorUserId: input.inspectorUserId,
        checklistJson: JSON.stringify(input.checklist),
        iphoneNfcTested: Boolean(input.iphoneNfcTested),
        iphoneNfcPassed: input.iphoneNfcTested ? input.iphoneNfcPassed ?? null : null,
        androidNfcTested: Boolean(input.androidNfcTested),
        androidNfcPassed: input.androidNfcTested ? input.androidNfcPassed ?? null : null,
        iphoneQrTested: Boolean(input.iphoneQrTested),
        iphoneQrPassed: input.iphoneQrTested ? input.iphoneQrPassed ?? null : null,
        androidQrTested: Boolean(input.androidQrTested),
        androidQrPassed: input.androidQrTested ? input.androidQrPassed ?? null : null,
        overallResult: input.overallResult,
        quarantineReason: input.quarantineReason?.trim() || null,
        notes: input.notes?.trim() || null,
        evidenceUrl: input.evidenceUrl?.trim() || null,
      },
    });

    const nextQualityStatus =
      input.overallResult === "PASSED" ? "PASSED" : "QUARANTINED";

    await tx.physicalCard.update({
      where: { id: card.id },
      data: {
        qualityStatus: nextQualityStatus,
        lifecycleStatus:
          input.overallResult === "PASSED" &&
          (card.lifecycleStatus === "IN_STOCK" ||
            card.lifecycleStatus === "RESERVED" ||
            card.lifecycleStatus === "ASSIGNED")
            ? "PRODUCED"
            : input.overallResult === "QUARANTINED" && card.lifecycleStatus === "PRODUCED"
              ? "DEFECTIVE"
              : card.lifecycleStatus,
      },
    });

    if (input.jobId) {
      await tx.productionJob.update({
        where: { id: input.jobId },
        data: {
          qualityStatus: nextQualityStatus,
          status: input.overallResult === "PASSED" ? "QUALITY_APPROVED" : "QUARANTINED",
        },
      });
    }

    return record;
  });

  await recordProductionAuditEvent({
    operatorUserId: input.inspectorUserId,
    physicalCardId: card.id,
    jobId: input.jobId ?? null,
    operationType:
      input.overallResult === "PASSED" ? "QUALITY_CONTROL_PASSED" : "QUALITY_CONTROL_QUARANTINED",
    previousState: card.qualityStatus,
    resultingState: input.overallResult === "PASSED" ? "PASSED" : "QUARANTINED",
    summary: `QC inspection on ${card.serialNumber}: ${input.overallResult}${
      input.quarantineReason ? ` (${input.quarantineReason})` : ""
    }`,
    mirrorPlatformAudit: true,
  });

  return inspection;
}
