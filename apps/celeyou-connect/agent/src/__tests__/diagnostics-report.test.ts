import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DIAGNOSTICS_SCHEMA_ID,
  DIAGNOSTICS_SCHEMA_VERSION,
  SDK_REQUIRED_LABEL,
  buildDiagnosticsReport,
  groupPhysicalDevices,
  maskTransportId,
} from "../diagnostics-report";
import { redactAgentDiagnosticPayload } from "../protocol";
import type { AdapterDiagnostics, DeviceDescriptor } from "../adapters/types";

// ---- Synthetic sensitive values (fake; never real credentials) -------------------------------------------------
const FAKE = {
  workstationSecret: "cyws_SYNTHETICsecretVALUE0123456789abcdefABCDEF",
  sessionToken: "cyss_SYNTHETICsessionVALUE0123456789abcdefABCDEF",
  pairingCode: "ZQ7PAIR4X9KD",
  signingKey: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  bearer: "Bearer SYNTHETIC.bearer-token_value123",
  basic: "Basic U1lOVEhFVElDOnBhc3N3b3Jk",
  jwt: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzeW50aGV0aWMifQ.c3ludGhldGljc2ln",
  pem: "-----BEGIN PRIVATE KEY-----\nMIIBVgIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----",
  cookie: "next-auth.session-token=SYNTHETICcookieVALUE123",
  home: "/Users/synthetic-person/Library/Application Support/CeleYou Connect",
};
const LITERALS = [
  FAKE.workstationSecret,
  FAKE.sessionToken,
  FAKE.pairingCode,
  FAKE.signingKey,
  "SYNTHETIC.bearer-token_value123",
  "U1lOVEhFVElDOnBhc3N3b3Jk",
  FAKE.jwt,
  "MIIBVgIBADANBgkqhkiG9w0BAQEFAASC",
  "SYNTHETICcookieVALUE123",
  "synthetic-person",
];

function assertNoLeak(value: unknown) {
  const text = JSON.stringify(value);
  for (const lit of LITERALS) assert.ok(!text.includes(lit), `leaked: ${lit.slice(0, 24)}…`);
}

const CAPS_UNKNOWN = Object.fromEntries(
  [
    "discover", "connect", "disconnect", "deviceInfo", "detectCardPresence", "detectCardRemoval", "identifyChip",
    "readUid", "readMemoryInfo", "readNdef", "writeNdef", "verifyNdef", "formatCard", "lockCard", "cancel", "reset",
    "diagnostics",
  ].map((k) => [k, "UNKNOWN"])
) as DeviceDescriptor["capabilities"];

const hid: DeviceDescriptor = {
  transportId: "hid://0416:8020:HF5259855F",
  adapterType: "usb-hid",
  adapterVersion: "1.2.0",
  manufacturer: "Generic",
  model: "HID Multi-Frequency RFID Reader/Copier",
  vendorId: "0416",
  productId: "8020",
  serialNumber: "HF5259855F",
  connectionProtocol: "USB HID (vendor-defined reports)",
  compatibilityStatus: "SDK_REQUIRED",
  capabilities: { ...CAPS_UNKNOWN, discover: "SUPPORTED", deviceInfo: "SUPPORTED", diagnostics: "SUPPORTED" },
  driverGuidance: "Manufacturer SDK or documented protocol required.",
  diagnostics: { missingDriversOrSdks: ["Manufacturer SDK / documented protocol for 0416:8020"] },
};
const nativeUsb: DeviceDescriptor = {
  ...hid,
  transportId: "usb://1:4:0416:8020",
  adapterType: "native-usb",
  serialNumber: null,
  connectionProtocol: "USB interface class 0x03",
  diagnostics: {},
};
const acr: DeviceDescriptor = {
  transportId: "ACS ACR122U PICC Interface 00 00",
  adapterType: "pcsc",
  adapterVersion: "1.0.0",
  manufacturer: "ACS",
  model: "ACR122U",
  connectionProtocol: "PC/SC",
  compatibilityStatus: "UNTESTED",
  capabilities: { ...CAPS_UNKNOWN, readUid: "UNAVAILABLE" },
};

const adapters: AdapterDiagnostics[] = [
  { adapterType: "usb-hid", adapterVersion: "1.2.0", transportAvailable: true, runtimeMessage: "ok", platform: "darwin", arch: "arm64", discoveredCount: 1, warnings: [], timestampIso: "2026-12-04T10:00:00.000Z" },
  { adapterType: "pcsc", adapterVersion: "1.0.0", transportAvailable: false, runtimeMessage: `pcsc failed Authorization: ${FAKE.bearer} home ${FAKE.home}`, platform: "darwin", arch: "arm64", discoveredCount: 0, warnings: [`pairing code: ${FAKE.pairingCode}`], timestampIso: "2026-12-04T10:00:00.000Z" },
  { adapterType: "manufacturer-sdk", adapterVersion: "0.1.0", transportAvailable: false, runtimeMessage: "No manufacturer SDK installed", platform: "darwin", arch: "arm64", discoveredCount: 0, warnings: ["No manufacturer SDK installed"], timestampIso: "2026-12-04T10:00:00.000Z" },
];

const baseInput = {
  now: new Date("2026-12-04T10:00:00.000Z"),
  appVersion: "1.0.0",
  agentVersion: "1.0.0",
  protocolVersion: "1.0",
  runtime: { runtime: "electron" as const, nodeVersion: "22.16.0", electronVersion: "35.7.5", abi: "133", platform: "darwin" as const, arch: "arm64" },
  connection: { state: "ONLINE", workstationCode: "WS-MAC-01", serverBaseUrl: "http://localhost:3000", lastHeartbeatAtIso: "2026-12-04T09:59:58.000Z", lastError: null },
  osInfo: { platform: "darwin", release: "25.0.0", version: "Darwin Kernel Version 25", arch: "arm64" },
};

describe("diagnostics report: schema and metadata", () => {
  const report = buildDiagnosticsReport({ ...baseInput, devices: [hid, nativeUsb], adapters });
  it("is versioned and timestamped", () => {
    assert.equal(report.schema, DIAGNOSTICS_SCHEMA_ID);
    assert.equal(report.schemaVersion, DIAGNOSTICS_SCHEMA_VERSION);
    assert.equal(report.exportedAtIso, "2026-12-04T10:00:00.000Z");
  });
  it("includes application, adapter, runtime and operating-system information", () => {
    assert.equal(report.application.appVersion, "1.0.0");
    assert.equal(report.application.agentVersion, "1.0.0");
    assert.equal(report.application.runtime.electronVersion, "35.7.5");
    assert.equal(report.application.runtime.abi, "133");
    assert.equal(report.operatingSystem.platform, "darwin");
    assert.equal(report.operatingSystem.release, "25.0.0");
    assert.deepEqual(report.adapters.map((a) => [a.adapterType, a.adapterVersion]), [["usb-hid", "1.2.0"], ["pcsc", "1.0.0"], ["manufacturer-sdk", "0.1.0"]]);
  });
  it("declares that no RF frequency or chip technology is asserted", () => {
    assert.equal(report.claims.rfFrequencyOrChipTechnologyAsserted, false);
    assert.ok(!/\b(125|13\.56)\s?[kM]?Hz\b/i.test(JSON.stringify(report)));
  });
});

describe("diagnostics report: physical devices vs transport interfaces vs adapters", () => {
  const report = buildDiagnosticsReport({ ...baseInput, devices: [hid, nativeUsb, acr], adapters });
  it("merges two OS paths to one reader into ONE physical device with TWO transport interfaces", () => {
    const usb = report.physicalDevices.filter((p) => p.vendorId === "0416");
    assert.equal(usb.length, 1);
    assert.equal(usb[0].interfaceCount, 2);
    assert.equal(report.transportInterfaces.filter((t) => t.physicalDeviceKey === usb[0].physicalDeviceKey).length, 2);
    assert.equal(report.summary.physicalDeviceCount, 2); // 0416:8020 + ACR122U
    assert.equal(report.summary.transportInterfaceCount, 3);
  });
  it("keeps the 0416:8020 classification as SDK_REQUIRED — NFC capabilities unverified", () => {
    const d = report.physicalDevices.find((p) => p.vendorId === "0416")!;
    assert.equal(d.compatibilityClassification, "SDK_REQUIRED");
    assert.equal(d.classificationLabel, SDK_REQUIRED_LABEL);
  });
  it("separates supported, unsupported and unverified operations; UNKNOWN is never 'supported'", () => {
    const d = report.physicalDevices.find((p) => p.vendorId === "0416")!;
    assert.deepEqual(d.supportedOperations, ["deviceInfo", "diagnostics", "discover"]);
    assert.ok(d.unverifiedOperations.includes("writeNdef") && d.unverifiedOperations.includes("readNdef"));
    assert.ok(!d.supportedOperations.includes("writeNdef"));
    assert.deepEqual(d.unsupportedOperations, []); // not claimed unsupported without documentation
    const a = report.physicalDevices.find((p) => p.manufacturer === "ACS")!;
    assert.deepEqual(a.unsupportedOperations, ["readUid"]);
  });
  it("reports missing manufacturer SDKs at device and adapter level", () => {
    const d = report.physicalDevices.find((p) => p.vendorId === "0416")!;
    assert.deepEqual(d.missingManufacturerSdks, ["Manufacturer SDK / documented protocol for 0416:8020"]);
    assert.equal(report.adapters.find((a) => a.adapterType === "manufacturer-sdk")!.manufacturerSdkMissing, true);
    assert.equal(report.adapters.find((a) => a.adapterType === "usb-hid")!.manufacturerSdkMissing, false);
  });
  it("lists available and unavailable adapters", () => {
    assert.deepEqual(report.summary.adaptersAvailable, ["usb-hid"]);
    assert.deepEqual(report.summary.adaptersUnavailable, ["pcsc", "manufacturer-sdk"]);
  });
  it("never keeps a PC/SC reader merged with a USB device and keeps two serial-bearing readers separate", () => {
    const second = { ...hid, transportId: "hid://0416:8020:OTHER00001", serialNumber: "OTHER00001" };
    assert.equal(groupPhysicalDevices([hid, second]).size, 2);
    // a serial-less path with two candidate readers is NOT guessed onto either: it stays a separate model-level entry
    const ambiguous = groupPhysicalDevices([hid, second, nativeUsb]);
    assert.equal(ambiguous.size, 3);
    assert.ok([...ambiguous.keys()].some((k) => k.endsWith("#model")));
    // with exactly one candidate it is merged
    assert.equal(groupPhysicalDevices([hid, nativeUsb]).size, 1);
  });
  it("masks device serial numbers", () => {
    const text = JSON.stringify(report);
    assert.ok(!text.includes("HF5259855F"));
    assert.equal(maskTransportId("hid://0416:8020:HF5259855F"), "hid://0416:8020:[serial]");
    assert.equal(report.physicalDevices.find((p) => p.vendorId === "0416")!.serialSuffix, "855F");
  });
  it("an empty device list yields zero physical devices (unplugged state)", () => {
    const r = buildDiagnosticsReport({ ...baseInput, devices: [], adapters });
    assert.equal(r.summary.physicalDeviceCount, 0);
    assert.equal(r.summary.transportInterfaceCount, 0);
  });
});

describe("diagnostic redaction with synthetic sensitive values", () => {
  it("removes secrets from keys and from free-text in the full report", () => {
    const dirty: DeviceDescriptor = { ...hid, driverGuidance: `see ${FAKE.pem} and cookie: ${FAKE.cookie}`, model: `HID ${FAKE.jwt}` };
    const report = buildDiagnosticsReport({
      ...baseInput,
      connection: { ...baseInput.connection, lastError: `401 for pairing code=${FAKE.pairingCode} Authorization: ${FAKE.basic} sig ${FAKE.signingKey} at ${FAKE.home}` },
      devices: [dirty],
      adapters,
    });
    assertNoLeak(report);
    const text = JSON.stringify(report);
    assert.ok(text.includes("[REDACTED"));
  });

  it("removes OS account names from paths", () => {
    const out = redactAgentDiagnosticPayload({ log: `crash at ${FAKE.home}/x.log and C:\\Users\\synthetic-person\\AppData` });
    assert.ok(!JSON.stringify(out).includes("synthetic-person"));
    assert.ok(JSON.stringify(out).includes("/Users/[USER]"));
  });

  it("redacts sensitive object keys of every kind", () => {
    const out = redactAgentDiagnosticPayload({
      workstationSecret: FAKE.workstationSecret,
      workstation_secret: FAKE.workstationSecret,
      sessionToken: FAKE.sessionToken,
      authToken: FAKE.sessionToken,
      pairingCode: FAKE.pairingCode,
      commandSigningKey: FAKE.signingKey,
      privateKey: FAKE.pem,
      signature: FAKE.signingKey,
      Authorization: FAKE.bearer,
      authorization: FAKE.basic,
      "x-celeyou-session-token": FAKE.sessionToken,
      Cookie: FAKE.cookie,
      password: "synthetic-password",
      apiKey: "synthetic-api-key",
      nested: { deep: [{ refreshToken: FAKE.sessionToken, headers: { Authorization: FAKE.bearer } }] },
      safe: { adapterVersion: "1.2.0", workstationCode: "WS-MAC-01" },
    });
    assertNoLeak(out);
    assert.equal((out as any).safe.adapterVersion, "1.2.0");
    assert.equal((out as any).safe.workstationCode, "WS-MAC-01");
    assert.equal((out as any).nested.deep[0].headers.Authorization, "[REDACTED]");
  });

  it("redacts secrets embedded in strings, headers and stack-trace-like text", () => {
    const text = [
      `GET /heartbeat Authorization: ${FAKE.bearer}`,
      `x-celeyou-session-token: ${FAKE.sessionToken}`,
      `x-celeyou-workstation-id: ws_123 secret=${FAKE.workstationSecret}`,
      `pairingCode: ${FAKE.pairingCode}`,
      `signing key=${FAKE.signingKey}`,
      `jwt ${FAKE.jwt}`,
      `Error at ${FAKE.home}/agent.log`,
    ].join("\n");
    assertNoLeak(redactAgentDiagnosticPayload(text));
    assertNoLeak(redactAgentDiagnosticPayload(new Error(`boom ${FAKE.bearer}`)));
  });

  it("does not over-redact device facts needed for support", () => {
    const out = redactAgentDiagnosticPayload({ vendorId: "0416", productId: "8020", uidHex: "04A1B2C3D4E5F6", adapterType: "usb-hid", note: "NTAG-like reader" });
    assert.deepEqual(out, { vendorId: "0416", productId: "8020", uidHex: "04A1B2C3D4E5F6", adapterType: "usb-hid", note: "NTAG-like reader" });
  });

  it("is safe on circular and deeply nested input", () => {
    const a: any = { name: "x" };
    a.self = a;
    assert.doesNotThrow(() => redactAgentDiagnosticPayload(a));
  });
});
