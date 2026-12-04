import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { CeleYouConnectAgent, type StoredWorkstationCredentials } from "../agent-client";
import { checkDeviceCanPerform } from "../capability-gate";
import { classifyHidDevice } from "../adapters/usb-hid-adapter";
import type { DeviceDescriptor, INfcAdapter } from "../adapters/types";

const KEY = "test-signing-key";
const URL_OK = "https://www.celeventic.com/n/abcDEF123456";

function caps(over: Record<string, string> = {}) {
  const base: Record<string, string> = {};
  for (const k of ["discover","connect","disconnect","deviceInfo","detectCardPresence","detectCardRemoval","identifyChip","readUid","readMemoryInfo","readNdef","writeNdef","verifyNdef","formatCard","lockCard","cancel","reset","diagnostics"]) base[k] = "UNKNOWN";
  return { ...base, ...over } as unknown as DeviceDescriptor["capabilities"];
}
function device(over: Partial<DeviceDescriptor> = {}): DeviceDescriptor {
  return {
    transportId: "hid://0416:8020:TEST", adapterType: "usb-hid", adapterVersion: "t",
    manufacturer: "Vendor", model: "Reader", compatibilityStatus: "SDK_REQUIRED",
    capabilities: caps(), ...over,
  } as DeviceDescriptor;
}

function fakeAdapter(calls: string[]): INfcAdapter {
  const rec = (n: string) => async () => { calls.push(n); return {} as never; };
  return {
    adapterType: "usb-hid", adapterVersion: "t", isSimulated: false,
    readNdef: rec("readNdef"), writeAndVerifyNdef: rec("writeAndVerifyNdef"),
    formatCard: rec("formatCard"), lockCard: rec("lockCard"), resetDevice: rec("resetDevice"),
  } as unknown as INfcAdapter;
}

const creds: StoredWorkstationCredentials = {
  serverBaseUrl: "http://localhost:3000", workstationId: "ws1", workstationCode: "WS", workstationName: "WS",
  workstationSecret: "x", sessionToken: "x", commandSigningKey: KEY, pairedAtIso: new Date().toISOString(),
};

let n = 0;
function signedCmd(operation: string, transportId: string | undefined) {
  const commandId = `cmd_${++n}`, nonce = `nonce_${n}_${Math.random()}`;
  const expiresAtIso = new Date(Date.now() + 60_000).toISOString();
  const canonical = JSON.stringify([commandId, "ws1", "", "", operation, URL_OK, nonce, expiresAtIso]);
  return {
    commandId, workstationId: "ws1", operation, nonce, expiresAtIso,
    signature: createHmac("sha256", KEY).update(canonical).digest("hex"),
    payload: { expectedUrl: URL_OK, transportId, tlvHex: "0300FE", allowOverwrite: false },
  };
}

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

async function run(operation: string, devices: DeviceDescriptor[], transportId: string | undefined) {
  const reports: Array<Record<string, unknown>> = [];
  globalThis.fetch = (async (_u: unknown, init?: { body?: string }) => {
    reports.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  const calls: string[] = [];
  const agent = new CeleYouConnectAgent({
    adapters: [fakeAdapter(calls)],
    vault: { load: async () => null, save: async () => {}, clear: async () => {} },
  });
  await (agent as unknown as { executeAuthorizedCommand: (...a: unknown[]) => Promise<void> })
    .executeAuthorizedCommand(creds, signedCmd(operation, transportId), devices);
  return { reports, calls };
}

describe("agent-side capability enforcement (last line of defence before hardware)", () => {
  for (const op of ["READ", "VERIFY", "WRITE", "REWRITE", "FORMAT", "LOCK"]) {
    it(`SDK_REQUIRED reader: ${op} is refused and the adapter is never touched`, async () => {
      const d = device();
      const { reports, calls } = await run(op, [d], d.transportId);
      assert.equal(reports.length, 1);
      assert.equal(reports[0].outcome, "FAILED");
      assert.equal(reports[0].errorCode, "SDK_REQUIRED");
      assert.deepEqual(calls, []);
    });
  }

  it("a stale 'SUPPORTED' claim does not help when the live status is READ_ONLY", async () => {
    const d = device({ compatibilityStatus: "READ_ONLY", capabilities: caps({ readNdef: "SUPPORTED", writeNdef: "SUPPORTED", verifyNdef: "SUPPORTED", formatCard: "SUPPORTED", lockCard: "SUPPORTED" }) });
    for (const op of ["WRITE", "FORMAT", "LOCK"]) {
      const { reports, calls } = await run(op, [d], d.transportId);
      assert.equal(reports[0].errorCode, "DEVICE_READ_ONLY", op);
      assert.deepEqual(calls, [], op);
    }
  });

  it("UNKNOWN / missing capability is treated as unsupported (default deny)", async () => {
    const d = device({ compatibilityStatus: "PARTIALLY_SUPPORTED", capabilities: caps({ writeNdef: "SUPPORTED" }) }); // verifyNdef UNKNOWN
    const { reports, calls } = await run("WRITE", [d], d.transportId);
    assert.equal(reports[0].outcome, "FAILED");
    assert.deepEqual(calls, []);
  });

  it("never falls back to another reader when the target transport is absent", async () => {
    const other = device({ transportId: "pcsc://other", adapterType: "usb-hid", compatibilityStatus: "SUPPORTED", capabilities: caps({ readNdef: "SUPPORTED", writeNdef: "SUPPORTED", verifyNdef: "SUPPORTED" }) });
    const { reports, calls } = await run("WRITE", [other], "hid://0416:8020:UNPLUGGED");
    assert.equal(reports[0].errorCode, "DEVICE_NOT_FOUND");
    assert.deepEqual(calls, []);
  });

  it("a command without any transport binding is refused for card operations", async () => {
    const d = device({ compatibilityStatus: "SUPPORTED", capabilities: caps({ readNdef: "SUPPORTED" }) });
    const { reports, calls } = await run("READ", [d], undefined);
    assert.equal(reports[0].errorCode, "DEVICE_NOT_FOUND");
    assert.deepEqual(calls, []);
  });

  it("positive control: a reader that live-reports SUPPORTED capabilities does reach the adapter", async () => {
    const d = device({ compatibilityStatus: "SUPPORTED", capabilities: caps({ readNdef: "SUPPORTED", verifyNdef: "SUPPORTED" }) });
    const { calls } = await run("READ", [d], d.transportId);
    assert.deepEqual(calls, ["readNdef"]);
  });

  it("pure gate: DISCOVER and RESET never touch cards and are not blocked", () => {
    assert.equal(checkDeviceCanPerform("DISCOVER", device()).ok, true);
    assert.equal(checkDeviceCanPerform("RESET", device()).ok, true);
  });

  it("0416:8020 is SDK_REQUIRED with every NFC capability unverified, and the claims name no chips", () => {
    const c = classifyHidDevice("0416", "8020");
    assert.equal(c.compatibilityStatus, "SDK_REQUIRED");
    for (const k of ["detectCardPresence", "readUid", "readNdef", "writeNdef", "verifyNdef", "formatCard", "lockCard"] as const) {
      assert.notEqual(c.capabilities[k], "SUPPORTED", k);
      assert.equal(c.capabilities[k], "UNKNOWN", `${k} is unverified, not proven unsupported`);
    }
    assert.match(c.driverGuidance, /NFC capabilities unverified/);
    assert.doesNotMatch(c.knownChipCompatibility.join(" "), /EM4100|T5557|EM4305|Hitag|FDX|MIFARE|NTAG/i);
  });
});
