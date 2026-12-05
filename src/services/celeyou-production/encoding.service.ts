import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import {
  calculateNdefUriFootprint,
  checkCapacityForChip,
  compareExpectedAndActualNdef,
  type TagContentState,
} from "@/lib/celeyou-production/ndef";
import {
  assertCardCanBeMarkedProduced,
  assertCardLifecycleTransition,
  canTransitionEncodingStatus,
  assertJobTransition,
} from "@/lib/celeyou-production/state-machine";
import { assertApprovedProductionNfcUrl } from "@/lib/celeyou-production/tokens";
import type {
  ChipTechnology,
  EncodingStatus,
  PhysicalCardLifecycleStatus,
  ProductionJobStatus,
  VerificationStatus,
} from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";
import { registerPhysicalCardForDigitalCard } from "./registry.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

const WORKSTATION_ONLINE_WINDOW_MS = 90_000;

export async function getWorkstationContext(input: {
  customerSearch?: string | null;
  customerPage?: number | string | null;
  customerLimit?: number | string | null;
  cardSearch?: string | null;
  cardPage?: number | string | null;
  cardLimit?: number | string | null;
  customerUserId?: string | null;
  jobPage?: number | string | null;
  jobLimit?: number | string | null;
  opPage?: number | string | null;
  opLimit?: number | string | null;
}) {
  await ensureProductionHubBaselineDefaults();

  const custPag = parsePaginationInput(
    { page: input.customerPage, limit: input.customerLimit },
    { limit: 15, maxLimit: 50 }
  );
  const cardPag = parsePaginationInput(
    { page: input.cardPage, limit: input.cardLimit },
    { limit: 15, maxLimit: 50 }
  );
  const jobPag = parsePaginationInput(
    { page: input.jobPage, limit: input.jobLimit },
    { limit: 15, maxLimit: 50 }
  );
  const opPag = parsePaginationInput(
    { page: input.opPage, limit: input.opLimit },
    { limit: 15, maxLimit: ADMIN_TABLE_LIMIT }
  );

  const custQ = (input.customerSearch ?? "").trim();
  const custWhere: Prisma.UserWhereInput = {
    digitalBusinessCards: { some: { deletedAt: null } },
    ...(custQ
      ? {
          OR: [
            { name: { contains: custQ } },
            { email: { contains: custQ } },
            { username: { contains: custQ } },
          ],
        }
      : {}),
  };

  const cardQ = (input.cardSearch ?? "").trim();
  const cardWhere: Prisma.DigitalBusinessCardWhereInput = {
    deletedAt: null,
    ...(input.customerUserId ? { userId: input.customerUserId } : {}),
    ...(cardQ
      ? {
          OR: [
            { displayName: { contains: cardQ } },
            { slug: { contains: cardQ } },
            { company: { contains: cardQ } },
            { publicToken: { contains: cardQ } },
            { user: { email: { contains: cardQ } } },
          ],
        }
      : {}),
  };

  const jobWhere: Prisma.ProductionJobWhereInput = {
    status: {
      in: [
        "QUEUED",
        "CLAIMED",
        "ARTWORK_APPROVED",
        "AWAITING_ENCODING",
        "ENCODING",
        "ENCODED",
        "AWAITING_VERIFICATION",
        "RECONCILIATION_REQUIRED",
        "FAILED",
      ],
    },
  };

  const now = Date.now();

  const [
    customers,
    customerTotal,
    cards,
    cardTotal,
    jobs,
    jobTotal,
    operations,
    operationTotal,
    pendingReconciliationCount,
    workstations,
    skus,
  ] = await Promise.all([
    prisma.user.findMany({
      where: custWhere,
      orderBy: { updatedAt: "desc" },
      skip: custPag.skip,
      take: custPag.limit,
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        status: true,
        organizationId: true,
        _count: { select: { digitalBusinessCards: true, physicalCardsCustomer: true } },
      },
    }),
    prisma.user.count({ where: custWhere }),
    prisma.digitalBusinessCard.findMany({
      where: cardWhere,
      orderBy: { updatedAt: "desc" },
      skip: cardPag.skip,
      take: cardPag.limit,
      select: {
        id: true,
        userId: true,
        slug: true,
        publicToken: true,
        displayName: true,
        title: true,
        company: true,
        avatarUrl: true,
        themeId: true,
        socials: true,
        isPublished: true,
        nfcEnabled: true,
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
        adminSuspendedAt: true,
        adminDeactivatedAt: true,
        user: { select: { id: true, name: true, email: true, username: true, status: true } },
        physicalCards: {
          where: { isSimulatedData: false, lifecycleStatus: { not: "RETIRED" } },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            serialNumber: true,
            publicToken: true,
            nfcUid: true,
            chipTechnology: true,
            detectedCapacityBytes: true,
            nfcDestinationUrl: true,
            printedQrDestinationUrl: true,
            encodingStatus: true,
            verificationStatus: true,
            qualityStatus: true,
            lifecycleStatus: true,
            adapterUsed: true,
            deviceModel: true,
            encodedAt: true,
            verifiedAt: true,
            sku: { select: { id: true, skuCode: true, name: true, material: true, color: true } },
          },
        },
      },
    }),
    prisma.digitalBusinessCard.count({ where: cardWhere }),
    prisma.productionJob.findMany({
      where: jobWhere,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      skip: jobPag.skip,
      take: jobPag.limit,
      include: {
        digitalCard: {
          select: { id: true, displayName: true, slug: true, publicToken: true, company: true },
        },
        physicalCard: {
          select: {
            id: true,
            serialNumber: true,
            publicToken: true,
            encodingStatus: true,
            verificationStatus: true,
          },
        },
        sku: { select: { id: true, skuCode: true, name: true } },
      },
    }),
    prisma.productionJob.count({ where: jobWhere }),
    prisma.encodingOperation.findMany({
      orderBy: { startedAt: "desc" },
      skip: opPag.skip,
      take: opPag.limit,
      include: {
        physicalCard: {
          select: {
            id: true,
            serialNumber: true,
            publicToken: true,
            digitalCard: { select: { id: true, displayName: true } },
          },
        },
        operatorUser: { select: { id: true, name: true, email: true } },
        workstation: { select: { id: true, code: true, name: true } },
        verifications: { orderBy: { checkedAt: "desc" }, take: 3 },
      },
    }),
    prisma.encodingOperation.count(),
    prisma.encodingOperation.count({ where: { status: "RECONCILIATION_REQUIRED" } }),
    prisma.productionWorkstation.findMany({
      where: { status: { in: ["ACTIVE", "PENDING_PAIRING"] } },
      orderBy: { updatedAt: "desc" },
      take: 25,
      include: {
        devices: {
          where: { isConnected: true },
          take: 10,
          select: {
            id: true,
            adapterType: true,
            manufacturer: true,
            model: true,
            vendorId: true,
            productId: true,
            serialNumber: true,
            compatibilityStatus: true,
            capabilitiesJson: true,
            diagnosticsJson: true,
            lastSeenAt: true,
          },
        },
      },
    }),
    prisma.productSku.findMany({
      where: { isActive: true },
      orderBy: { skuCode: "asc" },
      take: 50,
    }),
  ]);

  return {
    customers: paginatedResult(customers, customerTotal, custPag.page, custPag.limit),
    cards: paginatedResult(
      cards.map((c) => ({
        ...c,
        subscriptionExpiresAt: c.subscriptionExpiresAt?.toISOString() ?? null,
        adminSuspendedAt: c.adminSuspendedAt?.toISOString() ?? null,
        adminDeactivatedAt: c.adminDeactivatedAt?.toISOString() ?? null,
        physicalCards: c.physicalCards.map((pc) => ({
          ...pc,
          encodedAt: pc.encodedAt?.toISOString() ?? null,
          verifiedAt: pc.verifiedAt?.toISOString() ?? null,
        })),
      })),
      cardTotal,
      cardPag.page,
      cardPag.limit
    ),
    jobs: paginatedResult(
      jobs.map((j) => ({
        ...j,
        leaseExpiresAt: j.leaseExpiresAt?.toISOString() ?? null,
        startedAt: j.startedAt?.toISOString() ?? null,
        completedAt: j.completedAt?.toISOString() ?? null,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      })),
      jobTotal,
      jobPag.page,
      jobPag.limit
    ),
    operations: paginatedResult(
      operations.map((op) => ({
        ...op,
        startedAt: op.startedAt.toISOString(),
        finishedAt: op.finishedAt?.toISOString() ?? null,
        verifications: op.verifications.map((v) => ({
          ...v,
          checkedAt: v.checkedAt.toISOString(),
        })),
      })),
      operationTotal,
      opPag.page,
      opPag.limit
    ),
    pendingReconciliationCount,
    workstations: workstations.map((w) => {
      const online =
        w.status === "ACTIVE" &&
        Boolean(w.lastHeartbeatAt) &&
        now - w.lastHeartbeatAt!.getTime() <= WORKSTATION_ONLINE_WINDOW_MS;
      return {
        id: w.id,
        code: w.code,
        name: w.name,
        status: w.status,
        osPlatform: w.osPlatform,
        osArch: w.osArch,
        appVersion: w.appVersion,
        isOnline: online,
        lastHeartbeatAt: w.lastHeartbeatAt?.toISOString() ?? null,
        devices: w.devices.map((d) => ({
          ...d,
          lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        })),
      };
    }),
    skus,
  };
}

export async function assignPhysicalCardAtWorkstation(input: {
  digitalCardId: string;
  actorUserId: string;
  skuId?: string | null;
  nfcUid?: string | null;
  chipTechnology?: string | null;
  detectedCapacityBytes?: number | null;
  workstationId?: string | null;
  productionJobId?: string | null;
  correlationId?: string;
}) {
  const cleanUid = input.nfcUid?.trim() || null;
  if (cleanUid) {
    const existingUidCard = await prisma.physicalCard.findFirst({
      where: {
        nfcUid: cleanUid,
        isSimulatedData: false,
        lifecycleStatus: { notIn: ["RETIRED", "REPLACED", "DEFECTIVE"] },
        digitalCardId: { not: input.digitalCardId },
      },
      select: { id: true, serialNumber: true, digitalCard: { select: { displayName: true } } },
    });
    if (existingUidCard) {
      throw new ProductionHubError(
        "CARD_ALREADY_ASSIGNED",
        `This physical chip UID (${cleanUid}) is already assigned to ${existingUidCard.digitalCard?.displayName ?? existingUidCard.serialNumber}.`
      );
    }
  }

  const card = await registerPhysicalCardForDigitalCard({
    digitalCardId: input.digitalCardId,
    actorUserId: input.actorUserId,
    skuId: input.skuId,
    nfcUid: cleanUid,
    chipTechnology: input.chipTechnology,
    detectedCapacityBytes: input.detectedCapacityBytes,
    workstationId: input.workstationId,
    correlationId: input.correlationId,
  });

  if (input.productionJobId) {
    await prisma.productionJob.updateMany({
      where: {
        id: input.productionJobId,
        digitalCardId: input.digitalCardId,
        physicalCardId: null,
      },
      data: {
        physicalCardId: card.id,
        targetNfcUrl: card.nfcDestinationUrl,
      },
    });
  }

  return card;
}

export async function startEncodingOperation(input: {
  physicalCardId: string;
  operatorUserId: string;
  adapterType: string;
  adapterVersion?: string | null;
  operationType: "READ" | "WRITE" | "REWRITE" | "FORMAT" | "LOCK" | "VERIFY" | "MANUAL_ATTEST";
  workstationId?: string | null;
  deviceId?: string | null;
  jobId?: string | null;
  chipTechnology?: ChipTechnology;
  detectedCapacityBytes?: number | null;
  targetChipUid?: string | null;
  preWriteSnapshot?: Record<string, unknown> | null;
  idempotencyKey?: string;
  correlationId?: string;
}) {
  const correlationId = input.correlationId ?? randomUUID();
  const idempotencyKey = input.idempotencyKey ?? `enc_${randomUUID()}`;

  const existingIdemp = await prisma.encodingOperation.findUnique({
    where: { idempotencyKey },
  });
  if (existingIdemp) return existingIdemp;

  return prisma.$transaction(async (tx) => {
    const card = await tx.physicalCard.findUnique({
      where: { id: input.physicalCardId },
      include: { digitalCard: true },
    });
    if (!card) {
      throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card record not found.", {
        httpStatus: 404,
      });
    }
    if (!card.digitalCard || card.digitalCard.deletedAt) {
      throw new ProductionHubError(
        "DESTINATION_UNAVAILABLE",
        "Linked digital card is unavailable or deleted."
      );
    }
    if (
      card.lifecycleStatus === "STOLEN" ||
      card.lifecycleStatus === "LOST" ||
      card.lifecycleStatus === "RETIRED" ||
      card.lifecycleStatus === "REPLACED" ||
      card.lifecycleStatus === "DEFECTIVE"
    ) {
      throw new ProductionHubError(
        "PRODUCTION_JOB_CONFLICT",
        `Physical card in ${card.lifecycleStatus} state cannot be encoded.`
      );
    }

    const expectedUrl = assertApprovedProductionNfcUrl(card.nfcDestinationUrl);

    if (
      (input.operationType === "WRITE" ||
        input.operationType === "REWRITE" ||
        input.operationType === "MANUAL_ATTEST") &&
      input.chipTechnology
    ) {
      const footprint = calculateNdefUriFootprint(expectedUrl);
      const cap = checkCapacityForChip(
        footprint.tlvBytes,
        input.chipTechnology,
        input.detectedCapacityBytes
      );
      if (
        input.chipTechnology === "MIFARE_CLASSIC_1K" ||
        input.chipTechnology === "MIFARE_CLASSIC_4K" ||
        input.chipTechnology === "UNKNOWN"
      ) {
        throw new ProductionHubError(
          "CARD_UNSUPPORTED",
          `Chip technology ${input.chipTechnology} is not NDEF Type 2/4/5 compatible.`
        );
      }
      if (cap.usableBytes !== null && !cap.fits) {
        throw new ProductionHubError(
          "CARD_MEMORY_INSUFFICIENT",
          `NDEF payload (${footprint.tlvBytes} B) exceeds chip usable memory (${cap.usableBytes} B).`
        );
      }
    }

    // Prevent concurrent conflicting writes on the same physical card
    const activeOp = await tx.encodingOperation.findFirst({
      where: {
        physicalCardId: card.id,
        status: { in: ["AUTHORIZING", "AUTHORIZED", "DISPATCHED", "IN_PROGRESS"] },
      },
    });
    if (activeOp) {
      throw new ProductionHubError(
        "PRODUCTION_JOB_CONFLICT",
        "Another encoding operation is already active on this physical card."
      );
    }

    if (input.jobId) {
      const job = await tx.productionJob.findUnique({ where: { id: input.jobId } });
      if (!job) {
        throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Production job not found.", {
          httpStatus: 404,
        });
      }
      if (
        job.claimedByWorkstationId &&
        input.workstationId &&
        job.claimedByWorkstationId !== input.workstationId &&
        job.leaseExpiresAt &&
        job.leaseExpiresAt.getTime() > Date.now()
      ) {
        throw new ProductionHubError(
          "PRODUCTION_JOB_CONFLICT",
          "Production job is currently leased by another active workstation."
        );
      }
    }

    const op = await tx.encodingOperation.create({
      data: {
        idempotencyKey,
        jobId: input.jobId ?? null,
        physicalCardId: card.id,
        workstationId: input.workstationId ?? null,
        deviceId: input.deviceId ?? null,
        operatorUserId: input.operatorUserId,
        adapterType: input.adapterType,
        adapterVersion: input.adapterVersion ?? null,
        operationType: input.operationType,
        expectedUrl,
        targetChipUid: input.targetChipUid ?? card.nfcUid ?? null,
        preWriteSnapshotJson: input.preWriteSnapshot
          ? JSON.stringify(input.preWriteSnapshot)
          : null,
        status: "AUTHORIZED",
        correlationId,
      },
    });

    if (
      (input.operationType === "WRITE" || input.operationType === "REWRITE") &&
      canTransitionEncodingStatus(card.encodingStatus as EncodingStatus, "PENDING_COMMAND")
    ) {
      await tx.physicalCard.update({
        where: { id: card.id },
        data: { encodingStatus: "PENDING_COMMAND" },
      });
    }

    await recordProductionAuditEvent(
      {
        correlationId,
        operatorUserId: input.operatorUserId,
        workstationId: input.workstationId ?? null,
        deviceId: input.deviceId ?? null,
        physicalCardId: card.id,
        jobId: input.jobId ?? null,
        operationType: `ENCODING_OP_${input.operationType}_AUTHORIZED`,
        previousState: card.encodingStatus,
        resultingState: "PENDING_COMMAND",
        summary: `Authorized ${input.operationType} operation (${input.adapterType}) for ${card.serialNumber}`,
      },
      tx
    );

    return op;
  });
}

export async function recordManualEncodingAttestation(input: {
  physicalCardId: string;
  actorUserId: string;
  attestedReadbackUrl: string;
  externalToolUsed: string;
  confirmedTestedOnPhone: boolean;
  nfcUid?: string | null;
  chipTechnology?: string | null;
  qrVerified?: boolean;
  notes?: string | null;
  idempotencyKey?: string;
  correlationId?: string;
}) {
  if (!input.confirmedTestedOnPhone) {
    throw new ProductionHubError(
      "NDEF_VERIFICATION_FAILED",
      "Operator must confirm manual readback / phone tap verification before attesting."
    );
  }
  const externalToolUsed = input.externalToolUsed.trim();
  if (externalToolUsed.length < 2) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Specify the external encoding tool or smartphone app used for manual encoding."
    );
  }

  const correlationId = input.correlationId ?? randomUUID();
  const idempotencyKey = input.idempotencyKey ?? `manual_${randomUUID()}`;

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
    if (!card.digitalCard || card.digitalCard.deletedAt) {
      throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Linked digital card is unavailable.");
    }

    const expectedUrl = assertApprovedProductionNfcUrl(card.nfcDestinationUrl);
    const cmp = compareExpectedAndActualNdef(expectedUrl, [
      {
        tnf: 0x01,
        typeName: "U",
        kind: "URI",
        idHex: null,
        payloadHex: "",
        uri: input.attestedReadbackUrl.trim(),
        text: null,
        languageCode: null,
      },
    ]);

    if (!cmp.matched) {
      throw new ProductionHubError(
        "NDEF_VERIFICATION_FAILED",
        cmp.mismatchReason ?? "Attested readback URL does not match the approved card destination."
      );
    }

    const now = new Date();
    const op = await tx.encodingOperation.create({
      data: {
        idempotencyKey,
        physicalCardId: card.id,
        operatorUserId: input.actorUserId,
        adapterType: "MANUAL_FALLBACK",
        adapterVersion: externalToolUsed,
        operationType: "MANUAL_ATTEST",
        expectedUrl,
        observedChipUid: input.nfcUid?.trim() || card.nfcUid || null,
        status: "SUCCEEDED",
        reconciliationNotes: input.notes?.trim() || null,
        correlationId,
        finishedAt: now,
      },
    });

    const verification = await tx.encodingVerification.create({
      data: {
        operationId: op.id,
        physicalCardId: card.id,
        verificationMethod: "OPERATOR_ATTESTED",
        expectedDestination: expectedUrl,
        actualDestination: cmp.actualPrimaryUri,
        payloadMatched: true,
        publicUrlReachable: Boolean(card.digitalCard.isPublished),
        verifiedByUserId: input.actorUserId,
        evidenceNotes: [
          `Tool: ${externalToolUsed}`,
          input.qrVerified ? "QR destination confirmed" : null,
          input.notes?.trim() || null,
        ]
          .filter(Boolean)
          .join(" · "),
        checkedAt: now,
      },
    });

    const currentLife = card.lifecycleStatus as PhysicalCardLifecycleStatus;
    let nextLife = currentLife;
    if (currentLife === "ASSIGNED" || currentLife === "RESERVED" || currentLife === "IN_STOCK") {
      assertCardCanBeMarkedProduced({
        encodingStatus: "VERIFIED",
        verificationStatus: "OPERATOR_ATTESTED",
      });
      assertCardLifecycleTransition(currentLife, "PRODUCED");
      nextLife = "PRODUCED";
    }

    const updatedCard = await tx.physicalCard.update({
      where: { id: card.id },
      data: {
        nfcUid: input.nfcUid?.trim() || card.nfcUid,
        chipTechnology: input.chipTechnology?.trim() || card.chipTechnology,
        encodingStatus: "VERIFIED",
        verificationStatus: "OPERATOR_ATTESTED",
        lifecycleStatus: nextLife,
        adapterUsed: "MANUAL_FALLBACK",
        deviceModel: externalToolUsed,
        encodedAt: card.encodedAt ?? now,
        verifiedAt: now,
        productionOperatorId: input.actorUserId,
      },
    });

    await tx.productionJob.updateMany({
      where: {
        physicalCardId: card.id,
        status: {
          in: ["QUEUED", "CLAIMED", "AWAITING_ENCODING", "ENCODING", "ENCODED", "AWAITING_VERIFICATION"],
        },
      },
      data: {
        status: "VERIFIED",
        encodingStatus: "VERIFIED",
        verificationStatus: "OPERATOR_ATTESTED",
      },
    });

    await recordProductionAuditEvent(
      {
        correlationId,
        operatorUserId: input.actorUserId,
        physicalCardId: card.id,
        operationType: "MANUAL_ENCODING_ATTESTED",
        previousState: card.encodingStatus,
        resultingState: "VERIFIED",
        verificationResult: "OPERATOR_ATTESTED",
        summary: `Manual encoding attested via ${externalToolUsed} for ${card.serialNumber}`,
        meta: {
          externalToolUsed,
          verificationMethod: "OPERATOR_ATTESTED",
          qrVerified: Boolean(input.qrVerified),
        },
        mirrorPlatformAudit: true,
      },
      tx
    );

    return { operation: op, verification, physicalCard: updatedCard };
  });
}

export async function reconcileEncodingOperation(input: {
  operationId: string;
  actorUserId: string;
  observedTagState: TagContentState;
  observedNdefUrl?: string | null;
  observedChipUid?: string | null;
  /** @deprecated Ignored. A reconciliation is a human inspection and is always recorded as OPERATOR_ATTESTED. */
  verificationSource?: "HARDWARE_READBACK" | "OPERATOR_ATTESTED";
  notes: string;
  quarantineOnMismatch?: boolean;
  correlationId?: string;
}) {
  const notes = input.notes.trim();
  if (notes.length < 5) {
    throw new ProductionHubError(
      "RECONCILIATION_REQUIRED",
      "Provide inspection reconciliation notes (at least 5 characters)."
    );
  }

  const correlationId = input.correlationId ?? randomUUID();

  return prisma.$transaction(async (tx) => {
    const op = await tx.encodingOperation.findUnique({
      where: { id: input.operationId },
      include: { physicalCard: { include: { digitalCard: true } }, job: true },
    });
    if (!op) {
      throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Encoding operation not found.", {
        httpStatus: 404,
      });
    }
    if (
      op.status !== "RECONCILIATION_REQUIRED" &&
      op.status !== "FAILED" &&
      op.status !== "IN_PROGRESS" &&
      op.status !== "DISPATCHED"
    ) {
      throw new ProductionHubError(
        "PRODUCTION_JOB_CONFLICT",
        `Operation in ${op.status} state does not require reconciliation.`
      );
    }

    const expectedUrl = op.expectedUrl ?? op.physicalCard.nfcDestinationUrl;
    const actualUrl = input.observedNdefUrl?.trim() || null;
    const matched =
      input.observedTagState === "ENCODED_MATCHING" &&
      Boolean(actualUrl) &&
      compareExpectedAndActualNdef(expectedUrl, [
        {
          tnf: 0x01,
          typeName: "U",
          kind: "URI",
          idHex: null,
          payloadHex: "",
          uri: actualUrl,
          text: null,
          languageCode: null,
        },
      ]).matched;

    const now = new Date();
    // AUTO_VERIFIED may only come from a hardware readback result reported by CeleYou Connect
    // (submitWorkstationCommandResult). Anything entered through reconciliation is operator-supplied,
    // so a caller-asserted "HARDWARE_READBACK" must never be able to mint it.
    const verificationMethod: VerificationStatus = "OPERATOR_ATTESTED";

    if (matched) {
      const updatedOp = await tx.encodingOperation.update({
        where: { id: op.id },
        data: {
          status: "SUCCEEDED",
          observedChipUid: input.observedChipUid?.trim() || op.observedChipUid,
          reconciliationNotes: notes,
          errorCode: null,
          errorMessage: null,
          finishedAt: now,
        },
      });

      const verification = await tx.encodingVerification.create({
        data: {
          operationId: op.id,
          physicalCardId: op.physicalCardId,
          verificationMethod: "OPERATOR_ATTESTED",
          expectedDestination: expectedUrl,
          actualDestination: actualUrl,
          payloadMatched: true,
          publicUrlReachable: Boolean(op.physicalCard.digitalCard?.isPublished),
          verifiedByUserId: input.actorUserId,
          evidenceNotes: `Reconciled: ${notes}`,
          checkedAt: now,
        },
      });

      const curLife = op.physicalCard.lifecycleStatus as PhysicalCardLifecycleStatus;
      const nextLife =
        curLife === "ASSIGNED" || curLife === "RESERVED" || curLife === "IN_STOCK"
          ? "PRODUCED"
          : curLife;

      await tx.physicalCard.update({
        where: { id: op.physicalCardId },
        data: {
          nfcUid: input.observedChipUid?.trim() || op.physicalCard.nfcUid,
          encodingStatus: "VERIFIED",
          verificationStatus: verificationMethod,
          lifecycleStatus: nextLife,
          encodedAt: op.physicalCard.encodedAt ?? now,
          verifiedAt: now,
        },
      });

      if (op.jobId && op.job) {
        const curJob = op.job.status as ProductionJobStatus;
        if (curJob !== "VERIFIED") {
          assertJobTransition(curJob, "VERIFIED");
        }
        await tx.productionJob.update({
          where: { id: op.jobId },
          data: {
            status: "VERIFIED",
            encodingStatus: "VERIFIED",
            verificationStatus: verificationMethod,
            lastErrorCode: null,
            lastErrorMessage: null,
          },
        });
      }

      await recordProductionAuditEvent(
        {
          correlationId,
          operatorUserId: input.actorUserId,
          workstationId: op.workstationId,
          deviceId: op.deviceId,
          physicalCardId: op.physicalCardId,
          jobId: op.jobId,
          operationType: "ENCODING_RECONCILED_VERIFIED",
          previousState: op.status,
          resultingState: "SUCCEEDED",
          verificationResult: verificationMethod,
          summary: `Reconciled uncertain encoding operation ${op.id} as VERIFIED after physical inspection.`,
          meta: { observedTagState: input.observedTagState, notes },
          mirrorPlatformAudit: true,
        },
        tx
      );

      return { outcome: "VERIFIED" as const, operation: updatedOp, verification };
    }

    const updatedOp = await tx.encodingOperation.update({
      where: { id: op.id },
      data: {
        status: "FAILED",
        observedChipUid: input.observedChipUid?.trim() || op.observedChipUid,
        errorCode: "NDEF_VERIFICATION_FAILED",
        errorMessage: `Reconciliation failed (${input.observedTagState}).`,
        reconciliationNotes: notes,
        finishedAt: now,
      },
    });

    await tx.physicalCard.update({
      where: { id: op.physicalCardId },
      data: {
        encodingStatus: "FAILED",
        verificationStatus: "VERIFICATION_FAILED",
        qualityStatus: input.quarantineOnMismatch ? "QUARANTINED" : op.physicalCard.qualityStatus,
      },
    });

    if (op.jobId) {
      await tx.productionJob.update({
        where: { id: op.jobId },
        data: {
          status: input.quarantineOnMismatch ? "QUARANTINED" : "FAILED",
          encodingStatus: "FAILED",
          verificationStatus: "VERIFICATION_FAILED",
          lastErrorCode: "NDEF_VERIFICATION_FAILED",
          lastErrorMessage: notes,
        },
      });
    }

    await recordProductionAuditEvent(
      {
        correlationId,
        operatorUserId: input.actorUserId,
        workstationId: op.workstationId,
        deviceId: op.deviceId,
        physicalCardId: op.physicalCardId,
        jobId: op.jobId,
        operationType: "ENCODING_RECONCILED_FAILED",
        previousState: op.status,
        resultingState: "FAILED",
        verificationResult: "FAILED",
        errorCode: "NDEF_VERIFICATION_FAILED",
        summary: `Reconciled uncertain encoding operation ${op.id} as FAILED (${input.observedTagState}).`,
        meta: { observedTagState: input.observedTagState, actualUrl, notes },
        mirrorPlatformAudit: true,
      },
      tx
    );

    return { outcome: "FAILED" as const, operation: updatedOp, verification: null };
  });
}

export async function recordQrVerificationAtWorkstation(input: {
  physicalCardId: string;
  actorUserId: string;
  scannedUrl: string;
}) {
  const card = await prisma.physicalCard.findUnique({
    where: { id: input.physicalCardId },
    include: { digitalCard: { select: { id: true, publicToken: true, displayName: true } } },
  });
  if (!card || !card.digitalCard) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card or digital card not found.", {
      httpStatus: 404,
    });
  }

  const expectedQrUrl =
    card.printedQrDestinationUrl ||
    `https://www.celeventic.com/c/${card.digitalCard.publicToken}`;
  const scanned = input.scannedUrl.trim();
  const matched = scanned === expectedQrUrl;

  if (!matched) {
    await recordProductionAuditEvent({
      operatorUserId: input.actorUserId,
      physicalCardId: card.id,
      operationType: "QR_VERIFICATION_FAILED",
      verificationResult: "FAILED",
      errorCode: "DESTINATION_INVALID",
      summary: `QR mismatch on ${card.serialNumber}: scanned "${scanned}" vs expected "${expectedQrUrl}"`,
      mirrorPlatformAudit: true,
    });
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      `Scanned QR URL "${scanned}" does not match expected card QR "${expectedQrUrl}".`
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.printJob.updateMany({
      where: { physicalCardId: card.id },
      data: { qrVerifiedAt: new Date(), qrVerifiedMatch: true },
    });
    await recordProductionAuditEvent(
      {
        operatorUserId: input.actorUserId,
        physicalCardId: card.id,
        operationType: "QR_VERIFIED",
        verificationResult: "PASSED",
        summary: `Verified printed QR destination for ${card.serialNumber} (${card.digitalCard!.displayName})`,
      },
      tx
    );
  });

  return { matched: true, verifiedUrl: expectedQrUrl };
}
