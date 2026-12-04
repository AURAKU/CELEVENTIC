import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assertDeviceCanPerform, type GateDevice, type GateWorkstation } from "../device-gate";
import { ProductionHubError } from "../errors";

const NOW = new Date("2026-12-04T10:00:00Z");
const freshWs = { status: "ACTIVE", lastHeartbeatAt: new Date(NOW.getTime() - 5_000) };

const FULL_CAPS = JSON.stringify({
  readNdef: "SUPPORTED",
  writeNdef: "SUPPORTED",
  verifyNdef: "SUPPORTED",
  formatCard: "SUPPORTED",
  lockCard: "UNKNOWN",
});

function dev(over: Partial<GateDevice> = {}): GateDevice {
  return {
    workstationId: "ws1",
    isConnected: true,
    manufacturer: "ACS",
    model: "ACR1252U",
    compatibilityStatus: "VERIFIED",
    capabilitiesJson: FULL_CAPS,
    ...over,
  };
}

function codeOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    assert.ok(e instanceof ProductionHubError, "must throw ProductionHubError");
    return (e as ProductionHubError).code;
  }
}

const run = (operation: Parameters<typeof assertDeviceCanPerform>[0]["operation"], device: GateDevice | null, ws: GateWorkstation = freshWs) =>
  codeOf(() => assertDeviceCanPerform({ operation, workstationId: "ws1", device, workstation: ws, now: NOW }));

describe("Backend hardware gate (default-deny)", () => {
  it("allows write/read/verify/format on a connected, verified reader with SUPPORTED capabilities", () => {
    for (const op of ["READ", "WRITE", "REWRITE", "VERIFY", "FORMAT"] as const) {
      assert.equal(run(op, dev()), null, op);
    }
  });

  it("blocks the proprietary 0416:8020 copier (SDK_REQUIRED) for every card operation", () => {
    const copier = dev({
      manufacturer: "Nuvoton / Generic",
      model: "HID Multi-Frequency RFID Reader/Copier",
      compatibilityStatus: "SDK_REQUIRED",
      capabilitiesJson: JSON.stringify({ readNdef: "UNSUPPORTED", writeNdef: "UNSUPPORTED" }),
    });
    for (const op of ["READ", "WRITE", "REWRITE", "VERIFY", "FORMAT", "LOCK"] as const) {
      assert.equal(run(op, copier), "SDK_REQUIRED", op);
    }
  });

  it("treats UNKNOWN, UNAVAILABLE, missing and unparsable capabilities as NOT supported", () => {
    for (const caps of [
      JSON.stringify({ writeNdef: "UNKNOWN", verifyNdef: "SUPPORTED" }),
      JSON.stringify({ writeNdef: "UNAVAILABLE", verifyNdef: "SUPPORTED" }),
      JSON.stringify({}),
      "not-json",
    ]) {
      assert.equal(run("WRITE", dev({ capabilitiesJson: caps })), "DEVICE_READ_ONLY");
    }
  });

  it("refuses a write when the reader cannot independently verify", () => {
    const noVerify = dev({ capabilitiesJson: JSON.stringify({ writeNdef: "SUPPORTED", verifyNdef: "UNKNOWN" }) });
    assert.equal(run("WRITE", noVerify), "DEVICE_READ_ONLY");
  });

  it("READ_ONLY readers may read but never write, format or lock", () => {
    const ro = dev({
      compatibilityStatus: "READ_ONLY",
      capabilitiesJson: JSON.stringify({ readNdef: "SUPPORTED", writeNdef: "UNSUPPORTED", verifyNdef: "SUPPORTED" }),
    });
    assert.equal(run("READ", ro), null);
    assert.equal(run("WRITE", ro), "DEVICE_READ_ONLY");
    assert.equal(run("FORMAT", ro), "DEVICE_READ_ONLY");
    assert.equal(run("LOCK", ro), "DEVICE_READ_ONLY");
  });

  it("never allows permanent LOCK unless the agent explicitly reported lockCard SUPPORTED", () => {
    assert.notEqual(run("LOCK", dev()), null);
  });

  it("blocks writes even if a stale record claims SUPPORTED while status says DRIVER_REQUIRED", () => {
    assert.equal(run("WRITE", dev({ compatibilityStatus: "DRIVER_REQUIRED" })), "DRIVER_REQUIRED");
  });

  it("blocks disconnected readers, wrong-workstation readers and missing device selection", () => {
    assert.equal(run("WRITE", dev({ isConnected: false })), "DEVICE_DISCONNECTED");
    assert.equal(run("WRITE", dev({ workstationId: "other" })), "DEVICE_DISCONNECTED");
    assert.equal(run("WRITE", null), "DEVICE_NOT_FOUND");
    assert.equal(run("READ", null), "DEVICE_NOT_FOUND");
  });

  it("blocks stale ready-to-write state when the workstation heartbeat is old or the workstation is not ACTIVE", () => {
    const stale = { status: "ACTIVE", lastHeartbeatAt: new Date(NOW.getTime() - 120_000) };
    assert.equal(run("WRITE", dev(), stale), "WORKSTATION_OFFLINE");
    assert.equal(run("WRITE", dev(), { status: "ACTIVE", lastHeartbeatAt: null }), "WORKSTATION_OFFLINE");
    assert.equal(run("WRITE", dev(), { status: "REVOKED", lastHeartbeatAt: new Date(NOW.getTime() - 1000) }), "WORKSTATION_OFFLINE");
  });

  it("does not gate non-card operations such as DISCOVER", () => {
    assert.equal(run("DISCOVER", null), null);
  });
});
