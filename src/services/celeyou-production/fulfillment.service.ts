import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import {
  assertCardEligibleForDispatch,
  assertCardLifecycleTransition,
} from "@/lib/celeyou-production/state-machine";
import type { PhysicalCardLifecycleStatus, VerificationStatus } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";
import { applyPhysicalCardLifecycleAction } from "./registry.service";

export async function listFulfillmentAndWarranty(input: {
  page?: number | string | null;
  limit?: number | string | null;
  dispatchStatus?: string | null;
  claimStatus?: string | null;
}) {
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const dispatchWhere: Prisma.DispatchRecordWhereInput = {};
  if (input.dispatchStatus && input.dispatchStatus !== "all") {
    dispatchWhere.status = input.dispatchStatus;
  }

  const claimWhere: Prisma.WarrantyClaimWhereInput = {};
  if (input.claimStatus && input.claimStatus !== "all") {
    claimWhere.status = input.claimStatus;
  }

  const [readyToPackage, dispatches, totalDispatches, claims, totalClaims] = await Promise.all([
    prisma.physicalCard.findMany({
      where: {
        qualityStatus: "PASSED",
        verificationStatus: { in: ["AUTO_VERIFIED", "OPERATOR_ATTESTED"] },
        lifecycleStatus: { in: ["PRODUCED", "ASSIGNED"] },
        dispatches: { none: { status: { in: ["PACKAGED", "DISPATCHED", "IN_TRANSIT", "DELIVERED"] } } },
      },
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: {
        digitalCard: { select: { id: true, displayName: true, slug: true } },
        customerUser: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.dispatchRecord.findMany({
      where: dispatchWhere,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        physicalCard: {
          select: {
            id: true,
            serialNumber: true,
            publicToken: true,
            qualityStatus: true,
            lifecycleStatus: true,
          },
        },
        order: { select: { id: true, orderNumber: true } },
      },
    }),
    prisma.dispatchRecord.count({ where: dispatchWhere }),
    prisma.warrantyClaim.findMany({
      where: claimWhere,
      orderBy: { openedAt: "desc" },
      skip,
      take: limit,
      include: {
        physicalCard: {
          select: { id: true, serialNumber: true, publicToken: true, lifecycleStatus: true },
        },
        replacementCard: {
          select: { id: true, serialNumber: true, publicToken: true, lifecycleStatus: true },
        },
        customerUser: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.warrantyClaim.count({ where: claimWhere }),
  ]);

  return {
    readyToPackage,
    dispatches: paginatedResult(
      dispatches.map((d) => ({
        ...d,
        packagedAt: d.packagedAt?.toISOString() ?? null,
        dispatchedAt: d.dispatchedAt?.toISOString() ?? null,
        deliveredAt: d.deliveredAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      })),
      totalDispatches,
      page,
      limit
    ),
    claims: paginatedResult(
      claims.map((c) => ({
        ...c,
        openedAt: c.openedAt.toISOString(),
        resolvedAt: c.resolvedAt?.toISOString() ?? null,
      })),
      totalClaims,
      page,
      limit
    ),
  };
}

export async function packageCardForDispatch(input: {
  physicalCardId: string;
  recipientName: string;
  destinationAddress: string;
  notes?: string | null;
  actorUserId: string;
}) {
  const card = await prisma.physicalCard.findUnique({ where: { id: input.physicalCardId } });
  if (!card) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.");
  }

  // Enforce strict QC PASSED + verified NFC + safe lifecycle gate
  assertCardEligibleForDispatch({
    lifecycleStatus: card.lifecycleStatus as PhysicalCardLifecycleStatus,
    qualityStatus: card.qualityStatus,
    verificationStatus: card.verificationStatus as VerificationStatus,
  });

  const pkgCode = `PKG-${randomUUID().slice(0, 8).toUpperCase()}`;
  const record = await prisma.$transaction(async (tx) => {
    const dispatch = await tx.dispatchRecord.create({
      data: {
        orderId: card.productionOrderId,
        batchId: card.productionBatchId,
        physicalCardId: card.id,
        status: "PACKAGED",
        packageCode: pkgCode,
        recipientName: input.recipientName.trim(),
        destinationAddress: input.destinationAddress.trim(),
        packagedByUserId: input.actorUserId,
        packagedAt: new Date(),
        notes: input.notes?.trim() || null,
      },
    });

    await tx.productionJob.updateMany({
      where: { physicalCardId: card.id, status: "QUALITY_APPROVED" },
      data: { status: "PACKAGED" },
    });

    return dispatch;
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: card.id,
    orderId: card.productionOrderId,
    operationType: "CARD_PACKAGED",
    resultingState: "PACKAGED",
    summary: `Packaged card ${card.serialNumber} (${pkgCode}) for ${input.recipientName}.`,
  });

  return record;
}

export async function dispatchPackage(input: {
  dispatchId: string;
  carrier: string;
  trackingNumber: string;
  actorUserId: string;
}) {
  const existing = await prisma.dispatchRecord.findUnique({
    where: { id: input.dispatchId },
    include: { physicalCard: true },
  });
  if (!existing) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Dispatch record not found.");
  }
  if (existing.status !== "PACKAGED") {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Package must be PACKAGED before dispatch (currently ${existing.status}).`
    );
  }

  assertCardEligibleForDispatch({
    lifecycleStatus: existing.physicalCard.lifecycleStatus as PhysicalCardLifecycleStatus,
    qualityStatus: existing.physicalCard.qualityStatus,
    verificationStatus: existing.physicalCard.verificationStatus as VerificationStatus,
  });

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.dispatchRecord.update({
      where: { id: existing.id },
      data: {
        status: "DISPATCHED",
        carrier: input.carrier.trim(),
        trackingNumber: input.trackingNumber.trim(),
        dispatchedByUserId: input.actorUserId,
        dispatchedAt: now,
      },
    });

    await tx.productionJob.updateMany({
      where: { physicalCardId: existing.physicalCardId, status: "PACKAGED" },
      data: { status: "DISPATCHED" },
    });

    return rec;
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: existing.physicalCardId,
    operationType: "CARD_DISPATCHED",
    previousState: "PACKAGED",
    resultingState: "DISPATCHED",
    summary: `Dispatched ${existing.physicalCard.serialNumber} via ${input.carrier} (${input.trackingNumber}).`,
    mirrorPlatformAudit: true,
  });

  return updated;
}

export async function markDispatchDelivered(input: {
  dispatchId: string;
  actorUserId: string;
}) {
  const existing = await prisma.dispatchRecord.findUnique({
    where: { id: input.dispatchId },
    include: { physicalCard: true },
  });
  if (!existing) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Dispatch record not found.");
  }
  if (existing.status !== "DISPATCHED" && existing.status !== "IN_TRANSIT") {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Package cannot be marked delivered from state ${existing.status}.`
    );
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.dispatchRecord.update({
      where: { id: existing.id },
      data: { status: "DELIVERED", deliveredAt: now },
    });

    const cur = existing.physicalCard.lifecycleStatus as PhysicalCardLifecycleStatus;
    if (cur === "PRODUCED" || cur === "ASSIGNED") {
      assertCardLifecycleTransition(cur, "ACTIVE");
      await tx.physicalCard.update({
        where: { id: existing.physicalCardId },
        data: { lifecycleStatus: "ACTIVE", deliveredAt: now },
      });
    } else {
      await tx.physicalCard.update({
        where: { id: existing.physicalCardId },
        data: { deliveredAt: now },
      });
    }

    await tx.productionJob.updateMany({
      where: { physicalCardId: existing.physicalCardId, status: "DISPATCHED" },
      data: { status: "DELIVERED", completedAt: now },
    });

    return rec;
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: existing.physicalCardId,
    operationType: "CARD_DELIVERED",
    previousState: existing.status,
    resultingState: "DELIVERED",
    summary: `Delivered physical card ${existing.physicalCard.serialNumber} and activated lifecycle.`,
  });

  return updated;
}

export async function openWarrantyOrReturnClaim(input: {
  physicalCardId: string;
  claimType: "WARRANTY" | "RETURN" | "DEFECT" | "LOST" | "STOLEN";
  reason: string;
  actorUserId: string;
}) {
  const card = await prisma.physicalCard.findUnique({ where: { id: input.physicalCardId } });
  if (!card) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.");
  }
  if (input.reason.trim().length < 8) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Provide a detailed reason (at least 8 characters)."
    );
  }

  // Immediate server-side revocation for LOST / STOLEN claims
  if (input.claimType === "LOST" || input.claimType === "STOLEN") {
    await applyPhysicalCardLifecycleAction({
      physicalCardId: card.id,
      action: input.claimType === "LOST" ? "lost" : "stolen",
      actorUserId: input.actorUserId,
      reason: input.reason,
    });
  } else if (input.claimType === "DEFECT") {
    await applyPhysicalCardLifecycleAction({
      physicalCardId: card.id,
      action: "defective",
      actorUserId: input.actorUserId,
      reason: input.reason,
    });
  }

  const claim = await prisma.warrantyClaim.create({
    data: {
      claimNumber: `CLM-${randomUUID().slice(0, 8).toUpperCase()}`,
      physicalCardId: card.id,
      customerUserId: card.customerUserId,
      claimType: input.claimType,
      status: "OPEN",
      reason: input.reason.trim(),
      handledByUserId: input.actorUserId,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: card.id,
    operationType: "WARRANTY_CLAIM_OPENED",
    resultingState: `${input.claimType}:OPEN`,
    summary: `Opened ${input.claimType} claim ${claim.claimNumber} on ${card.serialNumber}. Note: server-side revocation blocks /n/{token} resolution but cannot erase static URLs already flashed onto an unrecovered chip.`,
    mirrorPlatformAudit: true,
  });

  return claim;
}

export async function resolveWarrantyClaimWithReplacement(input: {
  claimId: string;
  resolution: "APPROVE_REPLACE" | "APPROVE_NO_REPLACE" | "REJECT";
  resolutionNotes: string;
  actorUserId: string;
}) {
  const claim = await prisma.warrantyClaim.findUnique({ where: { id: input.claimId } });
  if (!claim) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Warranty claim not found.");
  }
  if (claim.status === "REPLACED" || claim.status === "CLOSED") {
    throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Claim is already closed.");
  }

  let replacementCardId: string | null = null;
  let nextStatus = "CLOSED";

  if (input.resolution === "APPROVE_REPLACE") {
    const res = await applyPhysicalCardLifecycleAction({
      physicalCardId: claim.physicalCardId,
      action: "replace",
      actorUserId: input.actorUserId,
      reason: `${claim.claimType} claim ${claim.claimNumber}: ${input.resolutionNotes}`,
    });
    replacementCardId = res.replacement?.id ?? null;
    nextStatus = "REPLACED";
  } else if (input.resolution === "REJECT") {
    nextStatus = "REJECTED";
  } else {
    nextStatus = "APPROVED";
  }

  const updated = await prisma.warrantyClaim.update({
    where: { id: claim.id },
    data: {
      status: nextStatus,
      resolutionNotes: input.resolutionNotes.trim(),
      replacementCardId,
      handledByUserId: input.actorUserId,
      resolvedAt: new Date(),
    },
    include: {
      replacementCard: {
        select: { id: true, serialNumber: true, publicToken: true, nfcDestinationUrl: true },
      },
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: claim.physicalCardId,
    operationType: "WARRANTY_CLAIM_RESOLVED",
    previousState: claim.status,
    resultingState: nextStatus,
    summary: `Resolved claim ${claim.claimNumber} -> ${nextStatus}${
      replacementCardId ? ` (replacement=${updated.replacementCard?.serialNumber})` : ""
    }`,
    mirrorPlatformAudit: true,
  });

  return updated;
}
