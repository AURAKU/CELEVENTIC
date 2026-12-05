/**
 * Versioned, redacted CeleYou Connect diagnostics report.
 *
 * Pure (no I/O) so it can be unit-tested with synthetic input. The report makes four distinctions explicit that the
 * earlier unversioned export blurred together:
 *   - physicalDevices   : one entry per physical reader (several OS paths to the same reader are merged)
 *   - transportInterfaces: every OS/driver path through which a physical device (or PC/SC reader) was seen
 *   - adapters          : which software adapters exist, their versions, and whether their native transport loads
 *   - per-device capability states split into supported / unsupported / unverified, plus missing manufacturer SDKs
 *
 * It asserts nothing about RF frequency or chip technology: only values the agent actually observed are reported, and
 * capability states of UNKNOWN stay "unverified" rather than being promoted or demoted.
 */
import os from "node:os";
import type { AdapterDiagnostics, CapabilityState, DeviceDescriptor } from "./adapters/types";
import type { NativeRuntimeInfo } from "./native-runtime";
import { redactAgentDiagnosticPayload } from "./protocol";

export const DIAGNOSTICS_SCHEMA_ID = "celeyou-connect.diagnostics";
/** Bump on any breaking change to the report shape. v1 was the earlier unversioned export. */
export const DIAGNOSTICS_SCHEMA_VERSION = 2;

export const SDK_REQUIRED_LABEL = "SDK_REQUIRED — NFC capabilities unverified";

export type DiagnosticsInput = {
  now?: Date;
  appVersion: string;
  agentVersion: string;
  protocolVersion: string;
  runtime: NativeRuntimeInfo;
  connection: {
    state: string;
    workstationCode: string | null;
    serverBaseUrl: string | null;
    lastHeartbeatAtIso: string | null;
    lastError: string | null;
  };
  devices: DeviceDescriptor[];
  adapters: AdapterDiagnostics[];
  /** Overridable for tests. */
  osInfo?: { platform: string; release: string; version: string; arch: string };
};

export type TransportInterfaceReport = {
  adapterType: string;
  adapterVersion: string;
  transportKind: string;
  /** Transport id with the device serial masked. */
  transportId: string;
  connectionProtocol: string;
  physicalDeviceKey: string;
  isSimulated: boolean;
};

export type PhysicalDeviceReport = {
  physicalDeviceKey: string;
  identityConfidence: "SERIAL" | "MODEL_ONLY" | "TRANSPORT_ONLY";
  vendorId: string | null;
  productId: string | null;
  manufacturer: string;
  model: string;
  serialPresent: boolean;
  serialSuffix: string | null;
  firmwareVersion: string | null;
  isSimulated: boolean;
  compatibilityClassification: string;
  classificationLabel: string;
  supportedOperations: string[];
  unsupportedOperations: string[];
  unverifiedOperations: string[];
  missingManufacturerSdks: string[];
  driverGuidance: string | null;
  interfaceCount: number;
};

export type DiagnosticsReport = ReturnType<typeof buildDiagnosticsReport>;

const lower = (v?: string | null) => (v ? v.toLowerCase() : null);

export function maskSerial(serial?: string | null): { present: boolean; suffix: string | null } {
  if (!serial) return { present: false, suffix: null };
  return { present: true, suffix: serial.length > 4 ? serial.slice(-4) : "****" };
}

/** Replace the serial segment of `hid://vid:pid:SERIAL` and any literal serial occurrence. */
export function maskTransportId(transportId: string, serial?: string | null): string {
  let out = transportId.replace(/^(hid:\/\/[0-9a-f]{4}:[0-9a-f]{4}:).+$/i, "$1[serial]");
  if (serial && serial.length >= 4) out = out.split(serial).join("[serial]");
  return out;
}

export function classificationLabel(status: string): string {
  return status === "SDK_REQUIRED" ? SDK_REQUIRED_LABEL : status;
}

function splitCapabilities(caps: Record<string, CapabilityState> | undefined) {
  const supported: string[] = [];
  const unsupported: string[] = [];
  const unverified: string[] = [];
  for (const [name, state] of Object.entries(caps ?? {})) {
    if (state === "SUPPORTED") supported.push(name);
    else if (state === "UNSUPPORTED" || state === "UNAVAILABLE") unsupported.push(name);
    else unverified.push(name); // UNKNOWN or anything unrecognised: never treated as supported
  }
  return { supported: supported.sort(), unsupported: unsupported.sort(), unverified: unverified.sort() };
}

function transportKind(d: DeviceDescriptor): string {
  switch (d.adapterType) {
    case "pcsc":
      return "pcsc-ccid-reader";
    case "usb-hid":
      return "hid-interface";
    case "native-usb":
      return "usb-interface";
    case "usb-serial":
      return "serial-port";
    case "manufacturer-sdk":
      return "manufacturer-sdk";
    default:
      return d.adapterType;
  }
}

/**
 * Group descriptors into physical devices. A serial-less descriptor with the same vendor/product as exactly one
 * serial-bearing group is treated as another path to that same reader; otherwise it stays model-level.
 */
export function groupPhysicalDevices(devices: DeviceDescriptor[]): Map<string, DeviceDescriptor[]> {
  const groups = new Map<string, DeviceDescriptor[]>();
  const serialGroupsByModel = new Map<string, string[]>();

  for (const d of devices) {
    const vp = d.vendorId && d.productId ? `${lower(d.vendorId)}:${lower(d.productId)}` : null;
    if (vp && d.serialNumber) {
      const key = `${vp}#${d.serialNumber}`;
      groups.set(key, [...(groups.get(key) ?? []), d]);
      const list = serialGroupsByModel.get(vp) ?? [];
      if (!list.includes(key)) list.push(key);
      serialGroupsByModel.set(vp, list);
    }
  }
  for (const d of devices) {
    if (d.vendorId && d.productId && d.serialNumber) continue;
    const vp = d.vendorId && d.productId ? `${lower(d.vendorId)}:${lower(d.productId)}` : null;
    const candidates = vp ? (serialGroupsByModel.get(vp) ?? []) : [];
    let key: string;
    if (vp && candidates.length === 1 && d.adapterType !== "pcsc") key = candidates[0];
    else if (vp && d.adapterType !== "pcsc") key = `${vp}#model`;
    else key = `${d.adapterType}#${d.transportId}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return groups;
}

function describeGroup(key: string, members: DeviceDescriptor[]): PhysicalDeviceReport {
  // Prefer the most informative member (serial-bearing, then non-native-usb) as the representative.
  const rep =
    members.find((m) => m.serialNumber) ?? members.find((m) => m.adapterType !== "native-usb") ?? members[0];
  const status = rep.compatibilityStatus;
  const caps = splitCapabilities(rep.capabilities);
  const sdks = new Set<string>();
  for (const m of members) for (const s of m.diagnostics?.missingDriversOrSdks ?? []) sdks.add(s);
  const serial = maskSerial(rep.serialNumber);
  const confidence: PhysicalDeviceReport["identityConfidence"] = rep.serialNumber
    ? "SERIAL"
    : rep.vendorId && rep.productId && rep.adapterType !== "pcsc"
      ? "MODEL_ONLY"
      : "TRANSPORT_ONLY";
  return {
    physicalDeviceKey: publicKey(key, rep),
    identityConfidence: confidence,
    vendorId: lower(rep.vendorId),
    productId: lower(rep.productId),
    manufacturer: rep.manufacturer,
    model: rep.model,
    serialPresent: serial.present,
    serialSuffix: serial.suffix,
    firmwareVersion: rep.firmwareVersion ?? null,
    isSimulated: Boolean(rep.isSimulated),
    compatibilityClassification: status,
    classificationLabel: classificationLabel(status),
    supportedOperations: caps.supported,
    unsupportedOperations: caps.unsupported,
    unverifiedOperations: caps.unverified,
    missingManufacturerSdks: [...sdks].sort(),
    driverGuidance: rep.driverGuidance ?? null,
    interfaceCount: members.length,
  };
}

/** Public group key never contains the serial. */
function publicKey(key: string, rep: DeviceDescriptor): string {
  const hash = key.includes("#") ? key.split("#")[0] : key;
  const s = maskSerial(rep.serialNumber);
  return s.present ? `${hash}#…${s.suffix}` : key.includes("#model") ? `${hash}#model` : maskTransportId(key, rep.serialNumber);
}

export function buildDiagnosticsReport(input: DiagnosticsInput) {
  const now = input.now ?? new Date();
  const groups = groupPhysicalDevices(input.devices);

  const physicalDevices: PhysicalDeviceReport[] = [];
  const transportInterfaces: TransportInterfaceReport[] = [];
  for (const [key, members] of groups) {
    const phys = describeGroup(key, members);
    physicalDevices.push(phys);
    for (const m of members) {
      transportInterfaces.push({
        adapterType: m.adapterType,
        adapterVersion: m.adapterVersion,
        transportKind: transportKind(m),
        transportId: maskTransportId(m.transportId, m.serialNumber),
        connectionProtocol: m.connectionProtocol,
        physicalDeviceKey: phys.physicalDeviceKey,
        isSimulated: Boolean(m.isSimulated),
      });
    }
  }

  const adapters = input.adapters.map((a) => ({
    adapterType: a.adapterType,
    adapterVersion: a.adapterVersion,
    transportAvailable: a.transportAvailable,
    runtimeMessage: a.runtimeMessage,
    discoveredCount: a.discoveredCount,
    warnings: a.warnings,
    driverRequirements: a.driverRequirements ?? null,
    // A manufacturer-SDK adapter that is not available is the "missing manufacturer SDK" signal at adapter level.
    manufacturerSdkMissing: a.adapterType === "manufacturer-sdk" && !a.transportAvailable,
  }));

  const osInfo = input.osInfo ?? {
    platform: os.platform(),
    release: os.release(),
    version: typeof os.version === "function" ? os.version() : "",
    arch: os.arch(),
  };

  const report = {
    schema: DIAGNOSTICS_SCHEMA_ID,
    schemaVersion: DIAGNOSTICS_SCHEMA_VERSION,
    exportedAtIso: now.toISOString(),
    redaction: {
      applied: true,
      note: "Workstation secrets, session tokens, pairing codes, signing keys, authorization headers and OS account names are removed. Device serial numbers are reduced to a 4-character suffix.",
    },
    application: {
      name: "CeleYou Connect",
      appVersion: input.appVersion,
      agentVersion: input.agentVersion,
      protocolVersion: input.protocolVersion,
      runtime: input.runtime,
    },
    operatingSystem: osInfo,
    workstation: {
      connectionState: input.connection.state,
      workstationCode: input.connection.workstationCode,
      serverBaseUrl: input.connection.serverBaseUrl,
      lastHeartbeatAtIso: input.connection.lastHeartbeatAtIso,
      lastError: input.connection.lastError,
    },
    summary: {
      physicalDeviceCount: physicalDevices.length,
      transportInterfaceCount: transportInterfaces.length,
      adaptersAvailable: adapters.filter((a) => a.transportAvailable).map((a) => a.adapterType),
      adaptersUnavailable: adapters.filter((a) => !a.transportAvailable).map((a) => a.adapterType),
      classifications: Object.fromEntries(
        physicalDevices.map((p) => [p.physicalDeviceKey, p.classificationLabel])
      ),
    },
    physicalDevices,
    transportInterfaces,
    adapters,
    claims: {
      rfFrequencyOrChipTechnologyAsserted: false,
      note: "No RF frequency or supported chip technology is claimed without manufacturer documentation or physical verification.",
    },
  };
  return redactAgentDiagnosticPayload(report);
}
