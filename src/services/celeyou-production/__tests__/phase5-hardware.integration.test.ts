import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase5-");
process.env.DATABASE_URL = databaseUrl;

import { detectBrowserHardwareCapabilities } from "@/lib/celeyou-production/browser-hardware";
import {
  classifyHidDevice,
  ManufacturerSdkAdapter,
  NativeUsbInspectionAdapter,
  UsbHidNfcAdapter,
  UsbSerialNfcAdapter,
} from "../../../../apps/celeyou-connect/agent/src/index";

describe("Phase 5 — Multi-Protocol Adapters & Compatibility Registry", () => {
  let adminUserId: string;

  before(async () => {
    const { prisma } = await import("@/lib/prisma");
    const admin = await prisma.user.create({
      data: {
        email: `hw-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "HW Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;
  });

  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("Adapter B (USB HID) classifies keyboard-wedge & 125 kHz readers as READ_ONLY and blocks writes", async () => {
    const classifiedWedge = classifyHidDevice("ffff", "0035");
    assert.equal(classifiedWedge.profileKind, "KEYBOARD_WEDGE");
    assert.equal(classifiedWedge.compatibilityStatus, "READ_ONLY");
    assert.equal(classifiedWedge.capabilities.writeNdef, "UNSUPPORTED");
    assert.equal(classifiedWedge.capabilities.readUid, "SUPPORTED");

    const classifiedUnknown = classifyHidDevice("1234", "9999");
    assert.equal(classifiedUnknown.profileKind, "UNKNOWN_HID");
    assert.equal(classifiedUnknown.capabilities.writeNdef, "UNSUPPORTED");

    const classifiedProprietary = classifyHidDevice("0416", "8020");
    assert.equal(classifiedProprietary.profileKind, "PROPRIETARY_VENDOR_HID");
    assert.equal(classifiedProprietary.compatibilityStatus, "SDK_REQUIRED");
    // Unverified, not proven unsupported: nothing may be inferred about NFC capability from USB descriptors,
    // yet the default-deny gate still refuses anything that is not exactly "SUPPORTED".
    assert.equal(classifiedProprietary.capabilities.writeNdef, "UNKNOWN");
    assert.equal(classifiedProprietary.capabilities.readNdef, "UNKNOWN");
    assert.notEqual(classifiedProprietary.capabilities.writeNdef, "SUPPORTED");
    assert.ok(classifiedProprietary.missingDriversOrSdks.length >= 2);

    const adapter = new UsbHidNfcAdapter();
    const res = await adapter.writeAndVerifyNdef();
    assert.equal(res.writeCommandIssued, false);
    assert.equal(res.readbackVerified, false);
    assert.equal(res.errorCode, "DEVICE_READ_ONLY");
  });

  it("Adapter C (USB Serial) refuses writes on undocumented serial ports and allows documented protocol plugins", async () => {
    const adapter = new UsbSerialNfcAdapter();
    const blocked = await adapter.writeAndVerifyNdef({
      transportId: "/dev/ttyUSB0",
      expectedUrl: "https://www.celeventic.com/n/test",
      tlvBytes: new Uint8Array([0x03, 0x00, 0xfe]),
    });
    assert.equal(blocked.writeCommandIssued, false);
    assert.equal(blocked.errorCode, "DEVICE_UNSUPPORTED");

    await assert.rejects(
      () => adapter.readNdef("/dev/ttyUSB0"),
      (e: Error) => e.message.includes("SDK_REQUIRED")
    );

    adapter.registerProtocolHandler({
      protocolId: "acme-serial-v1",
      vendorIds: ["1a86"],
      matchesPort: (p) => p.vendorId === "1a86",
      readNdef: async () => ({
        uidHex: "04112233445566",
        chipTechnology: "NTAG215",
        detectedCapacityBytes: 504,
        rawNdefHex: "",
        primaryUri: "https://www.celeventic.com/n/test",
        tagState: "ENCODED_VALID_NDEF",
        isPasswordProtected: false,
        isLocked: false,
      }),
      writeAndVerifyNdef: async ({ expectedUrl }) => ({
        writeCommandIssued: true,
        readbackVerified: true,
        chipTechnology: "NTAG215",
        detectedCapacityBytes: 504,
        observedPrimaryUri: expectedUrl,
      }),
    });
    const diag = await adapter.getDiagnostics();
    assert.equal(diag.adapterType, "usb-serial");
  });

  it("Adapter D (Native USB) exposes read-only descriptor triage and blocks arbitrary writes", async () => {
    const adapter = new NativeUsbInspectionAdapter();
    const caps = await adapter.getDeviceCapabilities();
    assert.equal(caps.discover, "SUPPORTED");
    assert.equal(caps.writeNdef, "UNSUPPORTED");
    const blocked = await adapter.writeAndVerifyNdef();
    assert.equal(blocked.writeCommandIssued, false);
    assert.equal(blocked.errorCode, "SDK_REQUIRED");
  });

  it("Adapter E (Manufacturer SDK) invokes registered versioned plugin safely", async () => {
    const adapter = new ManufacturerSdkAdapter();
    const baseCaps = await new NativeUsbInspectionAdapter().getDeviceCapabilities();
    adapter.registerPlugin({
      pluginId: "identiv-sdk",
      pluginVersion: "2.1.0",
      manufacturer: "Identiv",
      supportedModels: ["uTrust 3700F"],
      initialize: async () => ({ available: true }),
      discoverDevices: async () => [
        {
          transportId: "identiv-1",
          adapterType: "manufacturer-sdk",
          adapterVersion: "2.1.0",
          manufacturer: "Identiv",
          model: "uTrust 3700F",
          connectionProtocol: "Vendor SDK",
          compatibilityStatus: "VERIFIED",
          capabilities: { ...baseCaps, readNdef: "SUPPORTED", writeNdef: "SUPPORTED", verifyNdef: "SUPPORTED" },
          isSimulated: false,
        },
      ],
      getCapabilities: async () => ({
        ...baseCaps,
        readNdef: "SUPPORTED",
        writeNdef: "SUPPORTED",
        verifyNdef: "SUPPORTED",
      }),
      readNdef: async () => ({
        uidHex: "04998877665544",
        chipTechnology: "NTAG213",
        detectedCapacityBytes: 144,
        rawNdefHex: "",
        primaryUri: "https://www.celeventic.com/n/demo",
        tagState: "ENCODED_VALID_NDEF",
        isPasswordProtected: false,
        isLocked: false,
      }),
      writeAndVerifyNdef: async ({ expectedUrl }) => ({
        writeCommandIssued: true,
        readbackVerified: true,
        chipTechnology: "NTAG213",
        detectedCapacityBytes: 144,
        observedPrimaryUri: expectedUrl,
      }),
      dispose: async () => {},
    });

    const devs = await adapter.discoverDevices();
    assert.equal(devs[0].model, "uTrust 3700F");
    const r = await adapter.readNdef("identiv-1");
    assert.equal(r.primaryUri, "https://www.celeventic.com/n/demo");
  });

  it("Adapter F (Browser Hardware APIs) honestly detects unavailable capabilities in Node runtime", () => {
    const caps = detectBrowserHardwareCapabilities();
    assert.equal(caps.webNfcAvailable, false);
    assert.equal(caps.webUsbAvailable, false);
    assert.equal(caps.isSecureContext, false);
  });

  it("Hardware Compatibility Registry enforces VERIFIED/READ_ONLY rules & safe unknown USB triage", async () => {
    const {
      listHardwareCompatibilityAndDevices,
      triageUnknownUsbDevice,
      upsertHardwareCompatibilityProfile,
    } = await import("../hardware-registry.service");

    const listed = await listHardwareCompatibilityAndDevices({});
    assert.ok(listed.compatibility.total >= 5);

    await assert.rejects(() =>
      upsertHardwareCompatibilityProfile({
        manufacturer: "BadVendor",
        model: "X1",
        osSupport: ["macOS"],
        connectionProtocol: "PC/SC",
        adapterType: "pcsc",
        supportedChips: ["NTAG213"],
        canRead: true,
        canWrite: true,
        canNdef: true,
        canFormat: false,
        canLock: false,
        compatibilityStatus: "VERIFIED",
        testedAdapterVersion: null,
        actorUserId: adminUserId,
      })
    );

    const triageHit = await triageUnknownUsbDevice({
      vendorId: "072f",
      productId: "2200",
      exposedInterfaces: ["CCID_0x0B"],
    });
    assert.equal(triageHit.matchedRegistry, true);
    assert.equal(triageHit.writePermittedWithoutVerification, false);

    const triageUnknown = await triageUnknownUsbDevice({
      vendorId: "1234",
      productId: "abcd",
      exposedInterfaces: ["HID_KEYBOARD"],
    });
    assert.equal(triageUnknown.matchedRegistry, false);
    assert.equal(triageUnknown.inferredStatus, "READ_ONLY");
    assert.equal(triageUnknown.writePermittedWithoutVerification, false);
  });
});
