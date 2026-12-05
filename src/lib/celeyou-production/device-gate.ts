/**
 * Backend hardware safety gate.
 *
 * Default-deny: a hardware operation is allowed ONLY when the target reader is
 * connected, its workstation has a fresh heartbeat, its compatibility status
 * permits the operation, AND the agent explicitly reported the required
 * capability as "SUPPORTED". UNKNOWN / UNAVAILABLE / missing / unparsable
 * capability data is treated as "not supported".
 */
import { ProductionHubError } from "@/lib/celeyou-production/errors";

export type GatedOperation =
  | "READ"
  | "WRITE"
  | "REWRITE"
  | "VERIFY"
  | "FORMAT"
  | "LOCK"
  | "DISCOVER"
  | "RESET";

export const WORKSTATION_FRESH_WINDOW_MS = 90_000;

/** Operations that touch a physical card through a reader. */
export const CARD_TOUCHING_OPERATIONS: ReadonlySet<GatedOperation> = new Set([
  "READ",
  "WRITE",
  "REWRITE",
  "VERIFY",
  "FORMAT",
  "LOCK",
]);

const REQUIRED_CAPABILITIES: Record<GatedOperation, string[]> = {
  READ: ["readNdef"],
  WRITE: ["writeNdef", "verifyNdef"],
  REWRITE: ["writeNdef", "verifyNdef"],
  VERIFY: ["verifyNdef"],
  FORMAT: ["formatCard"],
  LOCK: ["lockCard"],
  DISCOVER: [],
  RESET: [],
};

/** Compatibility statuses that must never be allowed to write, regardless of reported capabilities. */
const NON_WRITING_STATUSES = new Set([
  "SDK_REQUIRED",
  "DRIVER_REQUIRED",
  "UNSUPPORTED",
  "INCOMPATIBLE",
  "READ_ONLY",
]);

/** Statuses that block every card-touching operation. */
const FULLY_BLOCKED_STATUSES = new Set(["SDK_REQUIRED", "DRIVER_REQUIRED", "UNSUPPORTED", "INCOMPATIBLE"]);

export type GateDevice = {
  workstationId: string;
  isConnected: boolean;
  manufacturer: string;
  model: string;
  compatibilityStatus: string;
  capabilitiesJson: string;
};

export type GateWorkstation = {
  status: string;
  lastHeartbeatAt: Date | null;
};

function parseCaps(json: string): Record<string, string> {
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function assertDeviceCanPerform(input: {
  operation: GatedOperation;
  workstationId: string;
  device: GateDevice | null;
  workstation: GateWorkstation | null;
  now?: Date;
}): void {
  const { operation, workstationId, device, workstation } = input;
  const now = input.now ?? new Date();

  if (!CARD_TOUCHING_OPERATIONS.has(operation)) return;

  if (!workstation || workstation.status !== "ACTIVE") {
    throw new ProductionHubError(
      "WORKSTATION_OFFLINE",
      "Workstation is not active; hardware operations are unavailable."
    );
  }
  if (
    !workstation.lastHeartbeatAt ||
    now.getTime() - workstation.lastHeartbeatAt.getTime() > WORKSTATION_FRESH_WINDOW_MS
  ) {
    throw new ProductionHubError(
      "WORKSTATION_OFFLINE",
      "CeleYou Connect has no recent heartbeat; reader state is stale and hardware operations are blocked."
    );
  }

  if (!device) {
    throw new ProductionHubError(
      "DEVICE_NOT_FOUND",
      "A specific connected reader must be selected for hardware card operations."
    );
  }
  if (device.workstationId !== workstationId || !device.isConnected) {
    throw new ProductionHubError(
      "DEVICE_DISCONNECTED",
      "Selected NFC reader is disconnected or does not belong to this workstation."
    );
  }

  const label = `${device.manufacturer} ${device.model}`;
  const status = device.compatibilityStatus;

  if (FULLY_BLOCKED_STATUSES.has(status)) {
    throw new ProductionHubError(
      status === "SDK_REQUIRED" ? "SDK_REQUIRED" : status === "DRIVER_REQUIRED" ? "DRIVER_REQUIRED" : "DEVICE_UNSUPPORTED",
      `${label} is classified ${status}; card operations are disabled until a verified integration exists.`
    );
  }
  const isWriting = operation === "WRITE" || operation === "REWRITE" || operation === "FORMAT" || operation === "LOCK";
  if (isWriting && NON_WRITING_STATUSES.has(status)) {
    throw new ProductionHubError(
      "DEVICE_READ_ONLY",
      `${label} is classified ${status} and cannot perform ${operation}.`
    );
  }

  const caps = parseCaps(device.capabilitiesJson);
  for (const cap of REQUIRED_CAPABILITIES[operation]) {
    if (caps[cap] !== "SUPPORTED") {
      throw new ProductionHubError(
        isWriting ? "DEVICE_READ_ONLY" : "DEVICE_UNSUPPORTED",
        `${label} has not reported verified support for ${cap} (reported: ${caps[cap] ?? "nothing"}); ${operation} blocked.`
      );
    }
  }
}
