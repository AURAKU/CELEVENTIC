import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_TABLE_LIMIT,
  parsePaginationInput,
  paginatedResult,
} from "@/lib/pagination";
import {
  ProductionHubError,
  redactSensitiveDiagnosticData,
} from "@/lib/celeyou-production/errors";
import type { HardwareCompatibilityStatus } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

export async function listHardwareCompatibilityAndDevices(input: {
  page?: number | string | null;
  limit?: number | string | null;
  status?: string | null;
  adapterType?: string | null;
  search?: string | null;
}) {
  await ensureProductionHubBaselineDefaults();
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT },
  );

  const where: Prisma.HardwareCompatibilityWhereInput = {};
  if (input.status && input.status !== "all") {
    where.compatibilityStatus = input.status;
  }
  if (input.adapterType && input.adapterType !== "all") {
    where.adapterType = input.adapterType;
  }
  const q = (input.search ?? "").trim();
  if (q) {
    where.OR = [
      { manufacturer: { contains: q } },
      { model: { contains: q } },
      { vendorId: { contains: q } },
      { productId: { contains: q } },
      { connectionProtocol: { contains: q } },
    ];
  }

  const [profiles, total, attachedDevices] = await Promise.all([
    prisma.hardwareCompatibility.findMany({
      where,
      orderBy: [
        { compatibilityStatus: "asc" },
        { manufacturer: "asc" },
        { model: "asc" },
      ],
      skip,
      take: limit,
    }),
    prisma.hardwareCompatibility.count({ where }),
    prisma.hardwareDevice.findMany({
      orderBy: [{ isConnected: "desc" }, { lastSeenAt: "desc" }],
      take: 40,
      include: {
        workstation: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            lastHeartbeatAt: true,
          },
        },
        compatibility: {
          select: {
            id: true,
            compatibilityStatus: true,
            knownLimitations: true,
            driverRequirements: true,
            supportedChipsJson: true,
          },
        },
      },
    }),
  ]);

  return {
    compatibility: paginatedResult(
      profiles.map((p) => ({
        ...p,
        osSupport: (() => {
          try {
            return JSON.parse(p.osSupportJson) as string[];
          } catch {
            return [];
          }
        })(),
        supportedChips: (() => {
          try {
            return JSON.parse(p.supportedChipsJson) as string[];
          } catch {
            return [];
          }
        })(),
        lastVerifiedAt: p.lastVerifiedAt?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      total,
      page,
      limit,
    ),
    connectedDevices: attachedDevices.map((d) => {
      const workstationOnline =
        d.workstation?.status === "ACTIVE" &&
        Boolean(d.workstation.lastHeartbeatAt) &&
        Date.now() - d.workstation.lastHeartbeatAt!.getTime() <= 90_000;
      return {
        ...d,
        // Stored flag is only trustworthy while the owning workstation is heartbeating.
        isConnected: d.isConnected && workstationOnline,
        staleConnection: d.isConnected && !workstationOnline,
        capabilities: (() => {
          try {
            return JSON.parse(d.capabilitiesJson) as Record<string, string>;
          } catch {
            return {};
          }
        })(),
        diagnostics: (() => {
          try {
            return JSON.parse(d.diagnosticsJson) as Record<string, unknown>;
          } catch {
            return {};
          }
        })(),
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      };
    }),
  };
}

export async function upsertHardwareCompatibilityProfile(input: {
  manufacturer: string;
  model: string;
  vendorId?: string | null;
  productId?: string | null;
  firmwarePattern?: string | null;
  driverRequirements?: string | null;
  osSupport: string[];
  connectionProtocol: string;
  adapterType: string;
  supportedChips: string[];
  canRead: boolean;
  canWrite: boolean;
  canNdef: boolean;
  canFormat: boolean;
  canLock: boolean;
  testedAdapterVersion?: string | null;
  compatibilityStatus: HardwareCompatibilityStatus;
  knownLimitations?: string | null;
  actorUserId: string;
}) {
  if (
    input.compatibilityStatus === "VERIFIED" &&
    !input.testedAdapterVersion?.trim()
  ) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Hardware cannot be marked VERIFIED without recording testedAdapterVersion.",
    );
  }
  if (
    input.compatibilityStatus === "READ_ONLY" &&
    (input.canWrite || input.canNdef)
  ) {
    throw new ProductionHubError(
      "DEVICE_READ_ONLY",
      "READ_ONLY devices cannot declare write or NDEF encoding capability.",
    );
  }

  const now = new Date();
  const saved = await prisma.hardwareCompatibility.upsert({
    where: {
      manufacturer_model_adapterType: {
        manufacturer: input.manufacturer.trim(),
        model: input.model.trim(),
        adapterType: input.adapterType.trim(),
      },
    },
    create: {
      manufacturer: input.manufacturer.trim(),
      model: input.model.trim(),
      vendorId: input.vendorId?.trim().toLowerCase() || null,
      productId: input.productId?.trim().toLowerCase() || null,
      firmwarePattern: input.firmwarePattern?.trim() || null,
      driverRequirements: input.driverRequirements?.trim() || null,
      osSupportJson: JSON.stringify(input.osSupport),
      connectionProtocol: input.connectionProtocol.trim(),
      adapterType: input.adapterType.trim(),
      supportedChipsJson: JSON.stringify(input.supportedChips),
      canRead: input.canRead,
      canWrite: input.canWrite,
      canNdef: input.canNdef,
      canFormat: input.canFormat,
      canLock: input.canLock,
      testedAdapterVersion: input.testedAdapterVersion?.trim() || null,
      compatibilityStatus: input.compatibilityStatus,
      lastVerifiedAt: input.compatibilityStatus === "VERIFIED" ? now : null,
      knownLimitations: input.knownLimitations?.trim() || null,
    },
    update: {
      vendorId: input.vendorId?.trim().toLowerCase() || null,
      productId: input.productId?.trim().toLowerCase() || null,
      firmwarePattern: input.firmwarePattern?.trim() || null,
      driverRequirements: input.driverRequirements?.trim() || null,
      osSupportJson: JSON.stringify(input.osSupport),
      connectionProtocol: input.connectionProtocol.trim(),
      supportedChipsJson: JSON.stringify(input.supportedChips),
      canRead: input.canRead,
      canWrite: input.canWrite,
      canNdef: input.canNdef,
      canFormat: input.canFormat,
      canLock: input.canLock,
      testedAdapterVersion: input.testedAdapterVersion?.trim() || null,
      compatibilityStatus: input.compatibilityStatus,
      lastVerifiedAt:
        input.compatibilityStatus === "VERIFIED" ? now : undefined,
      knownLimitations: input.knownLimitations?.trim() || null,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "HARDWARE_COMPATIBILITY_UPDATED",
    resultingState: saved.compatibilityStatus,
    adapterVersion: saved.testedAdapterVersion,
    summary: `Updated compatibility registry for ${saved.manufacturer} ${saved.model} (${saved.adapterType}) -> ${saved.compatibilityStatus}`,
    mirrorPlatformAudit: true,
  });

  return saved;
}

/**
 * Non-destructive triage for an unknown USB reader (§7):
 * Matches VID/PID and USB interface classes against supported adapters,
 * explains unsupported operations, and NEVER issues undocumented write bytes.
 */
export async function triageUnknownUsbDevice(input: {
  vendorId?: string | null;
  productId?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  exposedInterfaces: string[]; // e.g. ["CCID_0x0B", "HID_KEYBOARD", "HID_VENDOR", "USB_SERIAL", "VENDOR_0xFF"]
}) {
  await ensureProductionHubBaselineDefaults();
  const vid = input.vendorId?.trim().toLowerCase() || null;
  const pid = input.productId?.trim().toLowerCase() || null;

  const registryMatch =
    vid && pid
      ? await prisma.hardwareCompatibility.findFirst({
          where: { vendorId: vid, productId: pid },
        })
      : null;

  if (registryMatch) {
    return {
      matchedRegistry: true,
      registryProfile: registryMatch,
      recommendedAdapter: registryMatch.adapterType,
      safeOperations: [
        registryMatch.canRead ? "READ" : null,
        registryMatch.canWrite && registryMatch.canNdef ? "WRITE_NDEF" : null,
        registryMatch.canFormat ? "FORMAT" : null,
      ].filter(Boolean),
      blockedOperations: [
        !registryMatch.canWrite
          ? "WRITE_NDEF (unsupported or read-only)"
          : null,
        !registryMatch.canLock ? "PERMANENT_LOCK (not verified)" : null,
      ].filter(Boolean),
      driverGuidance:
        registryMatch.driverRequirements ??
        "Follow registered adapter instructions.",
      writePermittedWithoutVerification: false,
      redactedDiagnosticBundle: redactSensitiveDiagnosticData({
        input,
        matched: registryMatch.id,
      }),
    };
  }

  const ifaces = new Set(input.exposedInterfaces.map((x) => x.toUpperCase()));
  let recommendedAdapter = "manual-fallback";
  let status: HardwareCompatibilityStatus = "UNTESTED";
  let driverGuidance =
    "Device is unrecognized. Do NOT transmit write commands. Export diagnostics and verify manufacturer protocol or install vendor SDK.";
  const safeOperations = ["DISCOVER_DESCRIPTOR", "EXPORT_DIAGNOSTICS"];
  const blockedOperations = ["WRITE_NDEF", "FORMAT_CARD", "LOCK_CARD"];

  if (ifaces.has("CCID_0X0B") || ifaces.has("PCSC")) {
    recommendedAdapter = "pcsc";
    status = "UNTESTED";
    driverGuidance =
      "CCID Smart Card interface detected. Test non-destructive UID/NDEF read through PC/SC adapter before permitting production writes.";
    safeOperations.push("READ_UID_PCSC", "READ_NDEF_PCSC");
  } else if (ifaces.has("HID_KEYBOARD")) {
    recommendedAdapter = "usb-hid";
    status = "READ_ONLY";
    driverGuidance =
      "USB HID Keyboard-Emulation reader detected. Keyboard readers can only input UIDs and cannot encode NDEF URLs onto NFC chips.";
    safeOperations.push("READ_UID_WEDGE");
  } else if (ifaces.has("USB_SERIAL")) {
    recommendedAdapter = "usb-serial";
    status = "SDK_REQUIRED";
    driverGuidance =
      "USB Serial interface detected. Register a documented SerialProtocolHandler plugin for this manufacturer before writing.";
  } else if (ifaces.has("VENDOR_0XFF") || ifaces.has("HID_VENDOR")) {
    recommendedAdapter = "manufacturer-sdk";
    status = "SDK_REQUIRED";
    driverGuidance =
      "Proprietary USB vendor interface detected. Requires manufacturer SDK plugin & explicit capability verification.";
  }

  return {
    matchedRegistry: false,
    recommendedAdapter,
    inferredStatus: status,
    safeOperations,
    blockedOperations,
    driverGuidance,
    writePermittedWithoutVerification: false,
    redactedDiagnosticBundle: redactSensitiveDiagnosticData({
      triagedAtIso: new Date().toISOString(),
      vid,
      pid,
      manufacturer: input.manufacturer ?? "Unknown",
      model: input.model ?? "Unknown USB Device",
      exposedInterfaces: [...ifaces],
      recommendedAdapter,
      inferredStatus: status,
    }),
  };
}
