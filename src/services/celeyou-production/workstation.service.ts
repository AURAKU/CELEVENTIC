import { Prisma } from "@prisma/client";
import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto/sha256-hex";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError, redactSensitiveDiagnosticData } from "@/lib/celeyou-production/errors";
import { compareExpectedAndActualNdef } from "@/lib/celeyou-production/ndef";
import {
  dedupeReportedDevices,
  isStableTransportId,
  selectSupersededDeviceIds,
} from "@/lib/celeyou-production/device-identity";
import {
  assertCardCanBeMarkedProduced,
  assertCardLifecycleTransition,
  assertJobTransition,
} from "@/lib/celeyou-production/state-machine";
import {
  deriveWorkstationCommandKey,
  generateCommandNonce,
  generateWorkstationPairingCode,
  generateWorkstationSecret,
  signCommandEnvelope,
} from "@/lib/celeyou-production/tokens";
import type {
  PhysicalCardLifecycleStatus,
  ProductionJobStatus,
} from "@/lib/celeyou-production/types";
import {
  assertDeviceCanPerform,
  CARD_TOUCHING_OPERATIONS,
  type GatedOperation,
} from "@/lib/celeyou-production/device-gate";
import { recordProductionAuditEvent } from "./audit.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

const WORKSTATION_ONLINE_WINDOW_MS = 90_000;
const PAIRING_CODE_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export const CELEYOU_CONNECT_PROTOCOL_VERSION = "1.0";

export async function listWorkstations(input: {
  page?: number | string | null;
  limit?: number | string | null;
  status?: string | null;
  search?: string | null;
}) {
  await ensureProductionHubBaselineDefaults();
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const where: Prisma.ProductionWorkstationWhereInput = {};
  if (input.status && input.status !== "all") {
    where.status = input.status;
  }
  const q = (input.search ?? "").trim();
  if (q) {
    where.OR = [
      { code: { contains: q } },
      { name: { contains: q } },
      { hostname: { contains: q } },
    ];
  }

  const now = Date.now();

  const [rows, total] = await Promise.all([
    prisma.productionWorkstation.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
      include: {
        pairedByUser: { select: { id: true, name: true, email: true } },
        devices: {
          orderBy: [{ isConnected: "desc" }, { updatedAt: "desc" }],
          take: 20,
          include: {
            compatibility: {
              select: {
                id: true,
                compatibilityStatus: true,
                knownLimitations: true,
                driverRequirements: true,
              },
            },
          },
        },
        _count: {
          select: {
            sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } },
            commands: true,
          },
        },
      },
    }),
    prisma.productionWorkstation.count({ where }),
  ]);

  return paginatedResult(
    rows.map((ws) => {
      const online =
        ws.status === "ACTIVE" &&
        Boolean(ws.lastHeartbeatAt) &&
        now - ws.lastHeartbeatAt!.getTime() <= WORKSTATION_ONLINE_WINDOW_MS;
      return {
        id: ws.id,
        code: ws.code,
        name: ws.name,
        hostname: ws.hostname,
        osPlatform: ws.osPlatform,
        osArch: ws.osArch,
        appVersion: ws.appVersion,
        agentRuntime: (() => {
          try {
            const caps = JSON.parse(ws.capabilitiesJson) as {
              protocolVersion?: string;
              diagnostics?: { agentVersion?: string; runtime?: { node?: string; electron?: string | null; abi?: string } };
            };
            return {
              protocolVersion: caps.protocolVersion ?? null,
              agentVersion: caps.diagnostics?.agentVersion ?? null,
              nodeVersion: caps.diagnostics?.runtime?.node ?? null,
              electronVersion: caps.diagnostics?.runtime?.electron ?? null,
              abi: caps.diagnostics?.runtime?.abi ?? null,
            };
          } catch {
            return null;
          }
        })(),
        status: ws.status,
        online,
        pairedAt: ws.pairedAt?.toISOString() ?? null,
        pairedByUser: ws.pairedByUser,
        pairingCodeExpiresAt: ws.pairingCodeExpiresAt?.toISOString() ?? null,
        revokedAt: ws.revokedAt?.toISOString() ?? null,
        revocationReason: ws.revocationReason,
        lastHeartbeatAt: ws.lastHeartbeatAt?.toISOString() ?? null,
        createdAt: ws.createdAt.toISOString(),
        activeSessionsCount: ws._count.sessions,
        commandsCount: ws._count.commands,
        devices: ws.devices.map((d) => ({
          id: d.id,
          adapterType: d.adapterType,
          transportId: d.transportId,
          manufacturer: d.manufacturer,
          model: d.model,
          vendorId: d.vendorId,
          productId: d.productId,
          serialNumber: d.serialNumber,
          firmwareVersion: d.firmwareVersion,
          compatibilityStatus: d.compatibilityStatus,
          capabilities: (() => {
            try {
              return JSON.parse(d.capabilitiesJson);
            } catch {
              return {};
            }
          })(),
          diagnostics: (() => {
            try {
              return JSON.parse(d.diagnosticsJson);
            } catch {
              return {};
            }
          })(),
          // A reader only counts as connected while its workstation is itself online (fresh heartbeat).
          // If the app stops heartbeating, the stored flag is stale and must not be shown as live.
          isConnected: online && d.isConnected,
          staleConnection: !online && d.isConnected,
          lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
          compatibility: d.compatibility,
        })),
      };
    }),
    total,
    page,
    limit
  );
}

export async function createWorkstationAndMintPairingCode(input: {
  code: string;
  name: string;
  actorUserId: string;
  correlationId?: string;
}) {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanCode.length < 3 || cleanCode.length > 32) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Workstation code must be 3-32 uppercase alphanumeric/dash characters (e.g., WS-ACCRA-01)."
    );
  }
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    throw new ProductionHubError("DESTINATION_INVALID", "Workstation name is required.");
  }

  const existing = await prisma.productionWorkstation.findUnique({ where: { code: cleanCode } });
  if (existing) {
    throw new ProductionHubError(
      "PRODUCTION_JOB_CONFLICT",
      `Workstation code ${cleanCode} already exists.`
    );
  }

  const pairingCode = generateWorkstationPairingCode();
  const pairingCodeHash = sha256Hex(pairingCode);
  const pairingCodeExpiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS);

  const created = await prisma.$transaction(async (tx) => {
    const ws = await tx.productionWorkstation.create({
      data: {
        code: cleanCode,
        name: cleanName,
        status: "PENDING_PAIRING",
        pairingCodeHash,
        pairingCodeExpiresAt,
        pairedByUserId: input.actorUserId,
      },
    });

    await recordProductionAuditEvent(
      {
        correlationId: input.correlationId,
        operatorUserId: input.actorUserId,
        workstationId: ws.id,
        operationType: "WORKSTATION_CREATED",
        resultingState: "PENDING_PAIRING",
        summary: `Created workstation ${ws.code} (${ws.name}) and minted single-use 15m pairing code.`,
        mirrorPlatformAudit: true,
      },
      tx
    );
    return ws;
  });

  return {
    workstation: created,
    // Shown once to administrator; never persisted plaintext
    pairingCode,
    pairingCodeExpiresAt: pairingCodeExpiresAt.toISOString(),
  };
}

export async function rotateWorkstationPairingCode(input: {
  workstationId: string;
  actorUserId: string;
}) {
  const ws = await prisma.productionWorkstation.findUnique({
    where: { id: input.workstationId },
  });
  if (!ws) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Workstation not found.", {
      httpStatus: 404,
    });
  }
  if (ws.status === "REVOKED") {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Revoked workstations cannot be re-paired; create a new workstation record."
    );
  }

  const pairingCode = generateWorkstationPairingCode();
  const pairingCodeExpiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.productionWorkstation.update({
      where: { id: ws.id },
      data: {
        pairingCodeHash: sha256Hex(pairingCode),
        pairingCodeExpiresAt,
      },
    });
    await recordProductionAuditEvent(
      {
        operatorUserId: input.actorUserId,
        workstationId: ws.id,
        operationType: "WORKSTATION_PAIRING_ROTATED",
        summary: `Rotated single-use pairing code for ${ws.code}`,
      },
      tx
    );
  });

  return {
    workstationId: ws.id,
    code: ws.code,
    pairingCode,
    pairingCodeExpiresAt: pairingCodeExpiresAt.toISOString(),
  };
}

export async function revokeWorkstation(input: {
  workstationId: string;
  actorUserId: string;
  reason: string;
}) {
  const reason = input.reason.trim();
  if (reason.length < 5) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Provide a revocation reason of at least 5 characters."
    );
  }

  return prisma.$transaction(async (tx) => {
    const ws = await tx.productionWorkstation.findUnique({ where: { id: input.workstationId } });
    if (!ws) {
      throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Workstation not found.", {
        httpStatus: 404,
      });
    }

    const now = new Date();
    const updated = await tx.productionWorkstation.update({
      where: { id: ws.id },
      data: {
        status: "REVOKED",
        revokedAt: now,
        revocationReason: reason,
        pairingCodeHash: null,
        pairingCodeExpiresAt: null,
        credentialHash: null,
      },
    });

    await tx.workstationSession.updateMany({
      where: { workstationId: ws.id, revokedAt: null },
      data: { revokedAt: now },
    });

    await tx.hardwareDevice.updateMany({
      where: { workstationId: ws.id, isConnected: true },
      data: { isConnected: false },
    });

    await tx.workstationCommand.updateMany({
      where: { workstationId: ws.id, status: { in: ["AUTHORIZED", "DISPATCHED", "IN_PROGRESS"] } },
      data: { status: "CANCELLED", errorCode: "WORKSTATION_UNAUTHORIZED" },
    });

    await recordProductionAuditEvent(
      {
        operatorUserId: input.actorUserId,
        workstationId: ws.id,
        operationType: "WORKSTATION_REVOKED",
        previousState: ws.status,
        resultingState: "REVOKED",
        summary: `Revoked workstation ${ws.code}: ${reason}`,
        meta: { reason },
        mirrorPlatformAudit: true,
      },
      tx
    );

    return updated;
  });
}

export async function pairWorkstationWithCode(input: {
  workstationCode: string;
  pairingCode: string;
  hostname?: string | null;
  osPlatform?: string | null;
  osArch?: string | null;
  appVersion?: string | null;
}) {
  const code = input.workstationCode.trim().toUpperCase();
  const pairingHash = sha256Hex(input.pairingCode.trim().toUpperCase());

  return prisma.$transaction(async (tx) => {
    const ws = await tx.productionWorkstation.findUnique({ where: { code } });
    if (!ws || ws.status === "REVOKED" || ws.status === "SUSPENDED") {
      throw new ProductionHubError(
        "WORKSTATION_UNAUTHORIZED",
        "Workstation is unavailable, suspended, or revoked.",
        { httpStatus: 401 }
      );
    }
    // Distinct, secure outcomes. "Not active" depends only on server state (never on whether the guess matched), and
    // "expired" is only revealed to a caller who presented the correct code, so neither is an oracle for code values.
    // Revoked / suspended / unknown workstations stay deliberately indistinguishable (above).
    if (!ws.pairingCodeHash) {
      throw new ProductionHubError("PAIRING_CODE_NOT_ACTIVE", undefined, { httpStatus: 401 });
    }
    if (ws.pairingCodeHash !== pairingHash) {
      throw new ProductionHubError("PAIRING_CODE_INVALID", undefined, { httpStatus: 401 });
    }
    if (!ws.pairingCodeExpiresAt || ws.pairingCodeExpiresAt.getTime() <= Date.now()) {
      throw new ProductionHubError("PAIRING_CODE_EXPIRED", undefined, { httpStatus: 401 });
    }

    const workstationSecret = generateWorkstationSecret();
    const credentialHash = sha256Hex(workstationSecret);
    const commandSigningKey = deriveWorkstationCommandKey(credentialHash);
    const sessionToken = `cyss_${randomBytes(32).toString("base64url")}`;
    const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const now = new Date();

    const updated = await tx.productionWorkstation.update({
      where: { id: ws.id },
      data: {
        status: "ACTIVE",
        hostname: input.hostname?.trim() || ws.hostname,
        osPlatform: input.osPlatform?.trim() || ws.osPlatform,
        osArch: input.osArch?.trim() || ws.osArch,
        appVersion: input.appVersion?.trim() || ws.appVersion,
        credentialHash,
        pairingCodeHash: null, // single-use
        pairingCodeExpiresAt: null,
        pairedAt: now,
        lastHeartbeatAt: now,
      },
    });

    const operatorUserId = ws.pairedByUserId ?? (await tx.user.findFirst({
      where: { role: { in: ["SUPER_ADMIN", "ADMIN"] }, status: "ACTIVE" },
      select: { id: true },
    }))?.id;
    if (!operatorUserId) {
      throw new ProductionHubError("WORKSTATION_UNAUTHORIZED", "No valid pairing administrator.");
    }

    await tx.workstationSession.create({
      data: {
        workstationId: ws.id,
        operatorUserId,
        sessionTokenHash: sha256Hex(sessionToken),
        expiresAt: sessionExpiresAt,
      },
    });

    await recordProductionAuditEvent(
      {
        operatorUserId,
        workstationId: ws.id,
        operationType: "WORKSTATION_PAIRED",
        previousState: ws.status,
        resultingState: "ACTIVE",
        summary: `Paired desktop companion CeleYou Connect (${input.osPlatform ?? "unknown"}/${input.appVersion ?? "0.0.0"}) on ${ws.code}`,
      },
      tx
    );

    return {
      workstationId: updated.id,
      workstationCode: updated.code,
      workstationName: updated.name,
      protocolVersion: CELEYOU_CONNECT_PROTOCOL_VERSION,
      workstationSecret,
      sessionToken,
      commandSigningKey,
      sessionExpiresAt: sessionExpiresAt.toISOString(),
    };
  });
}

export async function authenticateConnectAgentRequest(input: {
  workstationId?: string | null;
  workstationSecret?: string | null;
  sessionToken?: string | null;
}) {
  const wsId = input.workstationId?.trim();
  const secret = input.workstationSecret?.trim();
  if (!wsId || !secret) {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Missing workstation credentials.",
      { httpStatus: 401 }
    );
  }

  const ws = await prisma.productionWorkstation.findUnique({ where: { id: wsId } });
  if (!ws || ws.status !== "ACTIVE" || !ws.credentialHash) {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Workstation is inactive, suspended, or revoked.",
      { httpStatus: 401 }
    );
  }
  if (sha256Hex(secret) !== ws.credentialHash) {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Invalid workstation credential.",
      { httpStatus: 401 }
    );
  }

  if (input.sessionToken) {
    const session = await prisma.workstationSession.findUnique({
      where: { sessionTokenHash: sha256Hex(input.sessionToken.trim()) },
    });
    if (
      !session ||
      session.workstationId !== ws.id ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new ProductionHubError(
        "WORKSTATION_UNAUTHORIZED",
        "Workstation session expired or revoked.",
        { httpStatus: 401 }
      );
    }
    await prisma.workstationSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    });
  }

  return ws;
}

export type AgentHeartbeatDeviceInput = {
  adapterType: string;
  transportId: string;
  manufacturer: string;
  model: string;
  vendorId?: string | null;
  productId?: string | null;
  serialNumber?: string | null;
  firmwareVersion?: string | null;
  capabilities: Record<string, string>;
  diagnostics?: Record<string, unknown>;
  isSimulated?: boolean;
};

export async function processAgentHeartbeat(input: {
  workstationId: string;
  osPlatform?: string | null;
  osArch?: string | null;
  appVersion?: string | null;
  protocolVersion?: string | null;
  devices: AgentHeartbeatDeviceInput[];
  diagnostics?: Record<string, unknown>;
}) {
  const now = new Date();
  const activeTransports = new Set<string>();
  // Duplicate prevention: one physical reader may be enumerated via several OS
  // paths; only its stable identity is registered (see device-identity.ts).
  const reportedDevices = dedupeReportedDevices(input.devices);

  await prisma.$transaction(async (tx) => {
    await tx.productionWorkstation.update({
      where: { id: input.workstationId },
      data: {
        lastHeartbeatAt: now,
        osPlatform: input.osPlatform ?? undefined,
        osArch: input.osArch ?? undefined,
        appVersion: input.appVersion ?? undefined,
        capabilitiesJson: JSON.stringify(
          redactSensitiveDiagnosticData({
            protocolVersion: input.protocolVersion ?? CELEYOU_CONNECT_PROTOCOL_VERSION,
            diagnostics: input.diagnostics ?? {},
          })
        ),
      },
    });

    for (const dev of reportedDevices) {
      if (dev.isSimulated && process.env.NODE_ENV === "production") {
        continue; // Never register simulated devices in production
      }
      const key = `${dev.adapterType}:${dev.transportId}`;
      activeTransports.add(key);

      // Look up registry compatibility by VID/PID or Manufacturer/Model; never assume VERIFIED
      const compat = await tx.hardwareCompatibility.findFirst({
        where: {
          OR: [
            ...(dev.vendorId && dev.productId
              ? [{ vendorId: dev.vendorId.toLowerCase(), productId: dev.productId.toLowerCase(), adapterType: dev.adapterType }]
              : []),
            { manufacturer: dev.manufacturer, model: dev.model, adapterType: dev.adapterType },
          ],
        },
      });

      const resolvedCompatStatus = dev.isSimulated
        ? "UNTESTED"
        : compat?.compatibilityStatus ?? "UNTESTED";

      await tx.hardwareDevice.upsert({
        where: {
          workstationId_adapterType_transportId: {
            workstationId: input.workstationId,
            adapterType: dev.adapterType,
            transportId: dev.transportId,
          },
        },
        create: {
          workstationId: input.workstationId,
          compatibilityId: compat?.id ?? null,
          adapterType: dev.adapterType,
          transportId: dev.transportId,
          manufacturer: dev.manufacturer,
          model: dev.model,
          vendorId: dev.vendorId?.toLowerCase() ?? null,
          productId: dev.productId?.toLowerCase() ?? null,
          serialNumber: dev.serialNumber ?? null,
          firmwareVersion: dev.firmwareVersion ?? null,
          compatibilityStatus: resolvedCompatStatus,
          capabilitiesJson: JSON.stringify(dev.capabilities),
          diagnosticsJson: JSON.stringify(redactSensitiveDiagnosticData(dev.diagnostics ?? {})),
          isConnected: true,
          lastSeenAt: now,
        },
        update: {
          compatibilityId: compat?.id ?? undefined,
          manufacturer: dev.manufacturer,
          model: dev.model,
          vendorId: dev.vendorId?.toLowerCase() ?? undefined,
          productId: dev.productId?.toLowerCase() ?? undefined,
          serialNumber: dev.serialNumber ?? undefined,
          firmwareVersion: dev.firmwareVersion ?? undefined,
          compatibilityStatus: resolvedCompatStatus,
          capabilitiesJson: JSON.stringify(dev.capabilities),
          diagnosticsJson: JSON.stringify(redactSensitiveDiagnosticData(dev.diagnostics ?? {})),
          isConnected: true,
          lastSeenAt: now,
        },
      });
    }

    const existingDevices = await tx.hardwareDevice.findMany({
      where: { workstationId: input.workstationId, isConnected: true },
      select: { id: true, adapterType: true, transportId: true },
    });
    const staleIds = existingDevices
      .filter((d) => !activeTransports.has(`${d.adapterType}:${d.transportId}`))
      .map((d) => d.id);
    if (staleIds.length > 0) {
      await tx.hardwareDevice.updateMany({
        where: { id: { in: staleIds } },
        data: { isConnected: false },
      });
    }

    // Retire legacy rows for the same reader that were registered under an
    // unstable transport id. Linked commands/operations keep their history
    // (FKs are ON DELETE SET NULL; the audit trail is untouched).
    const stableReported = reportedDevices.filter((d) => !d.isSimulated);
    if (stableReported.some((d) => isStableTransportId(d.transportId))) {
      const storedRows = await tx.hardwareDevice.findMany({
        where: { workstationId: input.workstationId, isConnected: false },
        select: { id: true, adapterType: true, transportId: true, vendorId: true, productId: true, isConnected: true },
      });
      const supersededIds = selectSupersededDeviceIds(storedRows, stableReported);
      if (supersededIds.length > 0) {
        await tx.hardwareDevice.deleteMany({ where: { id: { in: supersededIds } } });
      }
    }
  });

  return {
    ok: true,
    serverTimeIso: now.toISOString(),
    protocolVersion: CELEYOU_CONNECT_PROTOCOL_VERSION,
    connectedDevicesCount: reportedDevices.length,
  };
}

export async function createSignedWorkstationCommand(input: {
  workstationId: string;
  deviceId?: string | null;
  jobId?: string | null;
  physicalCardId?: string | null;
  encodingOpId?: string | null;
  operatorUserId: string;
  operation: "READ" | "WRITE" | "REWRITE" | "FORMAT" | "LOCK" | "VERIFY" | "DISCOVER" | "RESET";
  payload: Record<string, unknown>;
  expectedUrl?: string | null;
  ttlSeconds?: number;
  idempotencyKey?: string;
}) {
  const ws = await prisma.productionWorkstation.findUnique({
    where: { id: input.workstationId },
  });
  if (!ws || ws.status !== "ACTIVE" || !ws.credentialHash) {
    throw new ProductionHubError(
      "WORKSTATION_UNAUTHORIZED",
      "Workstation must be active and paired to receive hardware commands."
    );
  }

  // Defence in depth: the service refuses unsafe hardware commands even if a caller skipped the route-level gate.
  if (CARD_TOUCHING_OPERATIONS.has(input.operation as GatedOperation)) {
    const device = input.deviceId
      ? await prisma.hardwareDevice.findUnique({ where: { id: input.deviceId } })
      : null;
    assertDeviceCanPerform({
      operation: input.operation as GatedOperation,
      workstationId: ws.id,
      device,
      workstation: { status: ws.status, lastHeartbeatAt: ws.lastHeartbeatAt },
    });
  }

  const commandId = `cmd_${randomUUID().replace(/-/g, "")}`;
  const nonce = generateCommandNonce();
  const ttlMs = Math.max(15, Math.min(300, input.ttlSeconds ?? 90)) * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);
  const expiresAtIso = expiresAt.toISOString();
  const cmdKey = deriveWorkstationCommandKey(ws.credentialHash);

  const signature = signCommandEnvelope(
    {
      commandId,
      workstationId: ws.id,
      jobId: input.jobId ?? null,
      physicalCardId: input.physicalCardId ?? null,
      operation: input.operation,
      expectedUrl: input.expectedUrl ?? null,
      nonce,
      expiresAtIso,
    },
    cmdKey
  );

  const created = await prisma.workstationCommand.create({
    data: {
      id: commandId,
      workstationId: ws.id,
      deviceId: input.deviceId ?? null,
      jobId: input.jobId ?? null,
      physicalCardId: input.physicalCardId ?? null,
      encodingOpId: input.encodingOpId ?? null,
      operatorUserId: input.operatorUserId,
      operation: input.operation,
      payloadJson: JSON.stringify(input.payload),
      signature,
      nonce,
      idempotencyKey: input.idempotencyKey ?? `cmd_ik_${randomUUID()}`,
      status: "AUTHORIZED",
      expiresAt,
    },
  });

  return created;
}

export async function pollNextWorkstationCommand(workstationId: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    // Expire overdue pending commands cleanly
    await tx.workstationCommand.updateMany({
      where: {
        workstationId,
        status: "AUTHORIZED",
        expiresAt: { lte: now },
      },
      data: { status: "EXPIRED", errorCode: "OPERATION_TIMEOUT" },
    });

    // Re-validate against the reader's CURRENT state: a command that was legitimate when queued must not be
    // dispatched if the reader was since disconnected, reclassified, or lost a capability.
    let next = null as Awaited<ReturnType<typeof tx.workstationCommand.findFirst>>;
    for (let attempts = 0; attempts < 25; attempts++) {
      const candidate = await tx.workstationCommand.findFirst({
        where: {
          workstationId,
          status: "AUTHORIZED",
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: "asc" },
      });
      if (!candidate) return null;

      let refusal: ProductionHubError | null = null;
      if (CARD_TOUCHING_OPERATIONS.has(candidate.operation as GatedOperation)) {
        const device = candidate.deviceId
          ? await tx.hardwareDevice.findUnique({ where: { id: candidate.deviceId } })
          : null;
        const wsRow = await tx.productionWorkstation.findUnique({
          where: { id: workstationId },
          select: { status: true, lastHeartbeatAt: true },
        });
        try {
          assertDeviceCanPerform({
            operation: candidate.operation as GatedOperation,
            workstationId,
            device,
            workstation: wsRow,
            now,
          });
        } catch (e) {
          if (!(e instanceof ProductionHubError)) throw e;
          refusal = e;
        }
      }

      if (!refusal) {
        next = candidate;
        break;
      }

      await tx.workstationCommand.update({
        where: { id: candidate.id },
        data: {
          status: "FAILED",
          errorCode: refusal.code,
          completedAt: now,
          resultJson: JSON.stringify({ rejectedAtDispatch: true, message: refusal.message }),
        },
      });
      if (candidate.encodingOpId) {
        await tx.encodingOperation.updateMany({
          where: { id: candidate.encodingOpId, status: { in: ["AUTHORIZING", "AUTHORIZED", "DISPATCHED", "IN_PROGRESS"] } },
          data: {
            status: "FAILED",
            errorCode: refusal.code,
            errorMessage: `Refused at dispatch: ${refusal.message}`,
            finishedAt: now,
          },
        });
      }
      await recordProductionAuditEvent(
        {
          operatorUserId: candidate.operatorUserId,
          workstationId,
          deviceId: candidate.deviceId,
          physicalCardId: candidate.physicalCardId,
          jobId: candidate.jobId,
          operationType: `WORKSTATION_CMD_${candidate.operation}_REFUSED_AT_DISPATCH`,
          resultingState: "FAILED",
          errorCode: refusal.code,
          summary: `Queued ${candidate.operation} command refused at dispatch: ${refusal.message}`,
          mirrorPlatformAudit: true,
        },
        tx
      );
    }
    if (!next) return null;

    const claimed = await tx.workstationCommand.updateMany({
      where: { id: next.id, status: "AUTHORIZED" },
      data: { status: "DISPATCHED", dispatchedAt: now },
    });
    if (claimed.count === 0) return null;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(next.payloadJson);
    } catch {
      payload = {};
    }

    return {
      commandId: next.id,
      workstationId: next.workstationId,
      deviceId: next.deviceId,
      jobId: next.jobId,
      physicalCardId: next.physicalCardId,
      encodingOpId: next.encodingOpId,
      operation: next.operation,
      payload,
      nonce: next.nonce,
      expiresAtIso: next.expiresAt.toISOString(),
      signature: next.signature,
    };
  });
}

export async function submitWorkstationCommandResult(input: {
  workstationId: string;
  commandId: string;
  outcome: "SUCCEEDED" | "FAILED" | "WRITE_OUTCOME_UNKNOWN" | "CANCELLED";
  adapterType?: string;
  adapterVersion?: string;
  deviceModel?: string;
  uidHex?: string | null;
  chipTechnology?: string | null;
  detectedCapacityBytes?: number | null;
  observedPrimaryUri?: string | null;
  readbackMatched?: boolean;
  isSimulated?: boolean;
  errorCode?: string | null;
  message?: string | null;
  details?: Record<string, unknown>;
}) {
  if (input.isSimulated && process.env.NODE_ENV === "production") {
    throw new ProductionHubError(
      "PERMISSION_DENIED",
      "Simulated command execution results cannot update production records."
    );
  }

  return prisma.$transaction(async (tx) => {
    const cmd = await tx.workstationCommand.findUnique({ where: { id: input.commandId } });
    if (!cmd || cmd.workstationId !== input.workstationId) {
      throw new ProductionHubError("WORKSTATION_UNAUTHORIZED", "Command does not belong to this workstation.", {
        httpStatus: 403,
      });
    }
    if (cmd.status === "SUCCEEDED" || cmd.status === "FAILED" || cmd.status === "CANCELLED") {
      throw new ProductionHubError("PRODUCTION_JOB_CONFLICT", "Command already completed (replay rejected).", {
        httpStatus: 409,
      });
    }
    if (cmd.status === "EXPIRED" || cmd.expiresAt.getTime() <= Date.now()) {
      await tx.workstationCommand.update({
        where: { id: cmd.id },
        data: { status: "EXPIRED", errorCode: "OPERATION_TIMEOUT" },
      });
      throw new ProductionHubError("OPERATION_TIMEOUT", "Command authorization expired.", {
        httpStatus: 409,
      });
    }

    const now = new Date();
    const nextCmdStatus =
      input.outcome === "WRITE_OUTCOME_UNKNOWN" ? "RECONCILIATION_REQUIRED" : input.outcome;

    await tx.workstationCommand.update({
      where: { id: cmd.id },
      data: {
        status: nextCmdStatus,
        completedAt: now,
        errorCode: input.errorCode ?? null,
        resultJson: JSON.stringify(
          redactSensitiveDiagnosticData({
            outcome: input.outcome,
            uidHex: input.uidHex ?? null,
            chipTechnology: input.chipTechnology ?? null,
            detectedCapacityBytes: input.detectedCapacityBytes ?? null,
            observedPrimaryUri: input.observedPrimaryUri ?? null,
            readbackMatched: input.readbackMatched ?? false,
            message: input.message ?? null,
            details: input.details ?? {},
          })
        ),
      },
    });

    if (cmd.encodingOpId) {
      const op = await tx.encodingOperation.findUnique({
        where: { id: cmd.encodingOpId },
        include: { physicalCard: { include: { digitalCard: true } }, job: true },
      });
      if (op) {
        if (input.outcome === "WRITE_OUTCOME_UNKNOWN") {
          await tx.encodingOperation.update({
            where: { id: op.id },
            data: {
              status: "RECONCILIATION_REQUIRED",
              observedChipUid: input.uidHex ?? undefined,
              errorCode: "WRITE_OUTCOME_UNKNOWN",
              errorMessage: input.message ?? "Write outcome uncertain; physical card inspection required.",
              finishedAt: now,
            },
          });
          await tx.physicalCard.update({
            where: { id: op.physicalCardId },
            data: { encodingStatus: "WRITE_OUTCOME_UNKNOWN" },
          });
          if (op.jobId) {
            await tx.productionJob.update({
              where: { id: op.jobId },
              data: {
                status: "RECONCILIATION_REQUIRED",
                encodingStatus: "WRITE_OUTCOME_UNKNOWN",
                lastErrorCode: "WRITE_OUTCOME_UNKNOWN",
                lastErrorMessage: input.message ?? "Inspection required before retry.",
              },
            });
          }
        } else if (input.outcome === "SUCCEEDED") {
          const isWriteOp = cmd.operation === "WRITE" || cmd.operation === "REWRITE";
          if (isWriteOp) {
            const expectedUrl = op.expectedUrl ?? op.physicalCard.nfcDestinationUrl;
            const cmp = compareExpectedAndActualNdef(
              expectedUrl,
              input.observedPrimaryUri
                ? [
                    {
                      tnf: 0x01,
                      typeName: "U",
                      kind: "URI",
                      idHex: null,
                      payloadHex: "",
                      uri: input.observedPrimaryUri,
                      text: null,
                      languageCode: null,
                    },
                  ]
                : []
            );
            if (!input.readbackMatched || !cmp.matched) {
              throw new ProductionHubError(
                "NDEF_VERIFICATION_FAILED",
                cmp.mismatchReason ?? "Readback verification did not match expected NDEF URL."
              );
            }

            await tx.encodingOperation.update({
              where: { id: op.id },
              data: {
                status: "SUCCEEDED",
                observedChipUid: input.uidHex ?? undefined,
                observedCapacityBytes: input.detectedCapacityBytes ?? undefined,
                finishedAt: now,
              },
            });

            await tx.encodingVerification.create({
              data: {
                operationId: op.id,
                physicalCardId: op.physicalCardId,
                verificationMethod: "AUTO_READBACK",
                expectedDestination: expectedUrl,
                actualDestination: cmp.actualPrimaryUri,
                payloadMatched: true,
                publicUrlReachable: Boolean(op.physicalCard.digitalCard?.isPublished),
                verifiedByUserId: cmd.operatorUserId,
                evidenceNotes: `Hardware auto-readback via ${input.deviceModel ?? input.adapterType ?? "reader"}`,
                checkedAt: now,
              },
            });

            const curLife = op.physicalCard.lifecycleStatus as PhysicalCardLifecycleStatus;
            let nextLife = curLife;
            if (curLife === "ASSIGNED" || curLife === "RESERVED" || curLife === "IN_STOCK") {
              assertCardCanBeMarkedProduced({
                encodingStatus: "VERIFIED",
                verificationStatus: "AUTO_VERIFIED",
              });
              assertCardLifecycleTransition(currentOr(curLife), "PRODUCED");
              nextLife = "PRODUCED";
            }

            await tx.physicalCard.update({
              where: { id: op.physicalCardId },
              data: {
                nfcUid: input.uidHex ?? op.physicalCard.nfcUid,
                chipTechnology: input.chipTechnology ?? op.physicalCard.chipTechnology,
                detectedCapacityBytes:
                  input.detectedCapacityBytes ?? op.physicalCard.detectedCapacityBytes,
                encodingStatus: "VERIFIED",
                verificationStatus: "AUTO_VERIFIED",
                lifecycleStatus: nextLife,
                workstationId: cmd.workstationId,
                adapterUsed: input.adapterType ?? op.adapterType,
                deviceModel: input.deviceModel ?? op.physicalCard.deviceModel,
                encodedAt: op.physicalCard.encodedAt ?? now,
                verifiedAt: now,
                isSimulatedData: Boolean(input.isSimulated),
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
                  verificationStatus: "AUTO_VERIFIED",
                  lastErrorCode: null,
                  lastErrorMessage: null,
                },
              });
            }
          } else {
            await tx.encodingOperation.update({
              where: { id: op.id },
              data: {
                status: "SUCCEEDED",
                observedChipUid: input.uidHex ?? undefined,
                observedCapacityBytes: input.detectedCapacityBytes ?? undefined,
                finishedAt: now,
              },
            });
          }
        } else {
          // FAILED or CANCELLED
          await tx.encodingOperation.update({
            where: { id: op.id },
            data: {
              status: input.outcome === "CANCELLED" ? "CANCELLED" : "FAILED",
              errorCode: input.errorCode ?? "NDEF_WRITE_FAILED",
              errorMessage: input.message ?? "Hardware operation failed.",
              finishedAt: now,
            },
          });
          await tx.physicalCard.update({
            where: { id: op.physicalCardId },
            data: { encodingStatus: "FAILED" },
          });
        }
      }
    }

    await recordProductionAuditEvent(
      {
        operatorUserId: cmd.operatorUserId,
        workstationId: cmd.workstationId,
        deviceId: cmd.deviceId,
        physicalCardId: cmd.physicalCardId,
        jobId: cmd.jobId,
        operationType: `WORKSTATION_CMD_${cmd.operation}_${nextCmdStatus}`,
        resultingState: nextCmdStatus,
        errorCode: input.errorCode ?? null,
        adapterVersion: input.adapterVersion ?? null,
        summary: `Workstation command ${cmd.operation} finished as ${nextCmdStatus}${input.message ? `: ${input.message}` : ""}`,
        mirrorPlatformAudit: true,
      },
      tx
    );

    return { commandId: cmd.id, status: nextCmdStatus };
  });
}

function currentOr(status: PhysicalCardLifecycleStatus): PhysicalCardLifecycleStatus {
  return status;
}

export async function exportRedactedWorkstationDiagnostics(workstationId: string) {
  const ws = await prisma.productionWorkstation.findUnique({
    where: { id: workstationId },
    include: {
      devices: true,
      commands: { orderBy: { createdAt: "desc" }, take: 25 },
      auditEvents: { orderBy: { createdAt: "desc" }, take: 25 },
    },
  });
  if (!ws) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Workstation not found.", {
      httpStatus: 404,
    });
  }

  return redactSensitiveDiagnosticData({
    exportedAtIso: new Date().toISOString(),
    workstation: {
      id: ws.id,
      code: ws.code,
      name: ws.name,
      status: ws.status,
      hostname: ws.hostname,
      osPlatform: ws.osPlatform,
      osArch: ws.osArch,
      appVersion: ws.appVersion,
      lastHeartbeatAt: ws.lastHeartbeatAt?.toISOString() ?? null,
      capabilities: (() => {
        try {
          return JSON.parse(ws.capabilitiesJson);
        } catch {
          return {};
        }
      })(),
    },
    devices: ws.devices.map((d) => ({
      id: d.id,
      adapterType: d.adapterType,
      manufacturer: d.manufacturer,
      model: d.model,
      vendorId: d.vendorId,
      productId: d.productId,
      firmwareVersion: d.firmwareVersion,
      compatibilityStatus: d.compatibilityStatus,
      isConnected: d.isConnected,
      capabilities: (() => {
        try {
          return JSON.parse(d.capabilitiesJson);
        } catch {
          return {};
        }
      })(),
      diagnostics: (() => {
        try {
          return JSON.parse(d.diagnosticsJson);
        } catch {
          return {};
        }
      })(),
    })),
    recentCommands: ws.commands.map((c) => ({
      id: c.id,
      operation: c.operation,
      status: c.status,
      errorCode: c.errorCode,
      createdAt: c.createdAt.toISOString(),
      completedAt: c.completedAt?.toISOString() ?? null,
    })),
    recentAuditEvents: ws.auditEvents.map((e) => ({
      id: e.id,
      operationType: e.operationType,
      authorizationResult: e.authorizationResult,
      errorCode: e.errorCode,
      summary: e.summary,
      createdAt: e.createdAt.toISOString(),
    })),
  });
}
