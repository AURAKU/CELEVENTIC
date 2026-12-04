/**
 * Agent-side capability gate (defence in depth).
 *
 * The Hub refuses unsafe commands at enqueue and again at dispatch, but the agent is the last component
 * before the hardware, so it re-checks against the reader's LIVE descriptor and fails closed:
 * only a capability that the live adapter reports as exactly "SUPPORTED" permits the operation.
 * This mirrors src/lib/celeyou-production/device-gate.ts on the server (kept in sync by tests on both sides).
 */
import type { DeviceDescriptor } from "./adapters/types";

const REQUIRED: Record<string, string[]> = {
  READ: ["readNdef"],
  VERIFY: ["verifyNdef"],
  WRITE: ["writeNdef", "verifyNdef"],
  REWRITE: ["writeNdef", "verifyNdef"],
  FORMAT: ["formatCard"],
  LOCK: ["lockCard"],
};

const FULLY_BLOCKED = new Set(["SDK_REQUIRED", "DRIVER_REQUIRED", "UNSUPPORTED", "INCOMPATIBLE"]);
const NON_WRITING = new Set([...FULLY_BLOCKED, "READ_ONLY"]);

export type GateResult = { ok: true } | { ok: false; errorCode: string; message: string };

export function checkDeviceCanPerform(
  operation: string,
  device: Pick<DeviceDescriptor, "manufacturer" | "model" | "compatibilityStatus" | "capabilities">
): GateResult {
  const required = REQUIRED[operation];
  if (!required) return { ok: true }; // DISCOVER / RESET do not touch cards

  const label = `${device.manufacturer} ${device.model}`;
  const status = String(device.compatibilityStatus);
  if (FULLY_BLOCKED.has(status)) {
    return {
      ok: false,
      errorCode: status === "SDK_REQUIRED" ? "SDK_REQUIRED" : status === "DRIVER_REQUIRED" ? "DRIVER_REQUIRED" : "DEVICE_UNSUPPORTED",
      message: `${label} is classified ${status}; ${operation} refused by the agent.`,
    };
  }
  const isWriting = operation === "WRITE" || operation === "REWRITE" || operation === "FORMAT" || operation === "LOCK";
  if (isWriting && NON_WRITING.has(status)) {
    return { ok: false, errorCode: "DEVICE_READ_ONLY", message: `${label} is classified ${status}; ${operation} refused by the agent.` };
  }
  const caps = (device.capabilities ?? {}) as unknown as Record<string, unknown>;
  for (const cap of required) {
    if (caps[cap] !== "SUPPORTED") {
      return {
        ok: false,
        errorCode: isWriting ? "DEVICE_READ_ONLY" : "DEVICE_UNSUPPORTED",
        message: `${label} does not report verified support for ${cap} (reported: ${String(caps[cap] ?? "nothing")}); ${operation} refused by the agent.`,
      };
    }
  }
  return { ok: true };
}
