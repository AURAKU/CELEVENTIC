import { prisma } from "@/lib/prisma";
import { STANDARD_ID1_CARD_DIMENSIONS_MM } from "@/lib/celeyou-production/types";

const CANDIDATE_HARDWARE = [
  {
    manufacturer: "ACS",
    model: "ACR122U",
    vendorId: "072f",
    productId: "2200",
    driverRequirements: "macOS native CCID; Windows ACS PC/SC or Microsoft CCID driver; Linux libpcsclite + libacsccid1",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "linux-x64"]),
    connectionProtocol: "PC/SC (CCID ISO/IEC 14443)",
    adapterType: "pcsc",
    supportedChipsJson: JSON.stringify(["NTAG213", "NTAG215", "NTAG216", "MIFARE_ULTRALIGHT", "ISO14443_4"]),
    canRead: true,
    canWrite: true,
    canNdef: true,
    canFormat: true,
    canLock: true,
    compatibilityStatus: "UNTESTED",
    knownLimitations: "Candidate device only. Physical acceptance run required on target OS before marking VERIFIED.",
  },
  {
    manufacturer: "ACS",
    model: "ACR1252U",
    vendorId: "072f",
    productId: "223b",
    driverRequirements: "macOS native CCID; Windows ACS USB CCID driver; Linux pcscd + libacsccid1",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "windows-arm64", "linux-x64"]),
    connectionProtocol: "PC/SC (NFC Forum CCID)",
    adapterType: "pcsc",
    supportedChipsJson: JSON.stringify(["NTAG213", "NTAG215", "NTAG216", "MIFARE_ULTRALIGHT", "ISO14443_4"]),
    canRead: true,
    canWrite: true,
    canNdef: true,
    canFormat: true,
    canLock: true,
    compatibilityStatus: "UNTESTED",
    knownLimitations: "Candidate device only. Physical acceptance run required on target OS before marking VERIFIED.",
  },
  {
    manufacturer: "ACS",
    model: "ACR1552U",
    vendorId: "072f",
    // Product ID intentionally not asserted: record it from the first physical enumeration, never from memory.
    productId: null,
    driverRequirements: "macOS native CCID; Windows ACS USB CCID driver; Linux pcscd + libacsccid1 (verify on the actual unit).",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "windows-arm64", "linux-x64"]),
    connectionProtocol: "PC/SC (NFC Forum CCID)",
    adapterType: "pcsc",
    supportedChipsJson: JSON.stringify(["NTAG213", "NTAG215", "NTAG216", "MIFARE_ULTRALIGHT", "ISO14443_4"]),
    canRead: true,
    canWrite: true,
    canNdef: true,
    canFormat: false,
    canLock: false,
    compatibilityStatus: "UNTESTED",
    knownLimitations:
      "Candidate device only (not owned/tested). Physical acceptance run required on target OS before marking VERIFIED. Product ID to be recorded at first enumeration. Permanent lock is never assumed.",
  },
  {
    manufacturer: "Identiv",
    model: "uTrust 3700 F",
    vendorId: "04e6",
    productId: "5816",
    driverRequirements: "OS native CCID or Identiv uTrust PC/SC driver",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "linux-x64"]),
    connectionProtocol: "PC/SC (CCID)",
    adapterType: "pcsc",
    supportedChipsJson: JSON.stringify(["NTAG213", "NTAG215", "NTAG216", "ISO14443_4"]),
    canRead: true,
    canWrite: true,
    canNdef: true,
    canFormat: true,
    canLock: false,
    compatibilityStatus: "UNTESTED",
    knownLimitations: "Candidate PC/SC reader; lock/format capabilities require HIL verification.",
  },
  {
    manufacturer: "HID Global",
    model: "OMNIKEY 5022 / 5427 CK",
    vendorId: "076b",
    productId: "5022",
    driverRequirements: "CCID mode via OS PC/SC; keyboard-wedge mode is read-only",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "linux-x64"]),
    connectionProtocol: "PC/SC (CCID)",
    adapterType: "pcsc",
    supportedChipsJson: JSON.stringify(["NTAG213", "NTAG215", "NTAG216", "ISO14443_4"]),
    canRead: true,
    canWrite: true,
    canNdef: true,
    canFormat: true,
    canLock: false,
    compatibilityStatus: "UNTESTED",
    knownLimitations: "Ensure reader is configured in CCID mode rather than Keyboard Wedge mode.",
  },
  {
    manufacturer: "Generic",
    model: "13.56 MHz USB HID Keyboard Wedge",
    driverRequirements: "None (HID keyboard input)",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64", "windows-arm64", "linux-x64"]),
    connectionProtocol: "USB HID Keyboard Emulation",
    adapterType: "usb-hid",
    supportedChipsJson: JSON.stringify(["UID_ONLY"]),
    canRead: true,
    canWrite: false,
    canNdef: false,
    canFormat: false,
    canLock: false,
    compatibilityStatus: "READ_ONLY",
    knownLimitations: "Keyboard-emulation readers output UID text only and cannot write NDEF records.",
  },
  {
    manufacturer: "Generic",
    model: "125 kHz LF RFID Reader (EM4100/TK4100)",
    driverRequirements: "USB HID / Serial",
    osSupportJson: JSON.stringify(["macos-arm64", "macos-x64", "windows-x64"]),
    connectionProtocol: "125 kHz Low Frequency",
    adapterType: "usb-hid",
    supportedChipsJson: JSON.stringify(["EM4100"]),
    canRead: false,
    canWrite: false,
    canNdef: false,
    canFormat: false,
    canLock: false,
    compatibilityStatus: "UNSUPPORTED",
    knownLimitations: "125 kHz RFID tags are incompatible with smartphone 13.56 MHz NFC tapping.",
  },
  {
    manufacturer: "Nuvoton / Generic",
    model: "HID Multi-Frequency RFID Reader/Copier (RFID Reader)",
    vendorId: "0416",
    productId: "8020",
    driverRequirements:
      "No documented protocol or manufacturer SDK is available to CeleYou for this device. macOS enumerates it as a generic HID device with no PC/SC CCID interface. A vendor protocol specification or SDK is required before any NFC capability can be evaluated.",
    // Deliberately empty: OS support and chip support are unverified and must not be inferred from USB descriptors.
    osSupportJson: JSON.stringify([]),
    connectionProtocol: "USB HID (vendor-defined reports; protocol undocumented; no CCID interface observed)",
    adapterType: "usb-hid",
    supportedChipsJson: JSON.stringify([]),
    canRead: false,
    canWrite: false,
    canNdef: false,
    canFormat: false,
    canLock: false,
    compatibilityStatus: "SDK_REQUIRED",
    knownLimitations:
      "SDK_REQUIRED — NFC capabilities unverified. USB descriptors only show that the OS detects a HID device; they do not establish RF technology, supported chips, or read/write capability. No NFC capability of this reader has been verified and none is assumed. Use a verified PC/SC CCID writer for NDEF encoding, or supply a documented protocol/SDK for this device.",
  },
] as const;

const DEFAULT_SKUS = [
  {
    skuCode: "CY-CARD-PVC-MATTE-BLK",
    name: "CeleYou Matte Black PVC Smart Card (NTAG215)",
    category: "pvc",
    variant: "Matte Black",
    material: "PVC",
    color: "Obsidian Black",
    chipSpec: "NTAG215 (504 bytes)",
    unitCostMinor: 2500,
    retailPriceMinor: 19900,
    reorderThreshold: 50,
    trackerCapable: false,
  },
  {
    skuCode: "CY-CARD-PVC-PEARL-WHT",
    name: "CeleYou Pearl White PVC Smart Card (NTAG215)",
    category: "pvc",
    variant: "Pearl White",
    material: "PVC",
    color: "Ivory White",
    chipSpec: "NTAG215 (504 bytes)",
    unitCostMinor: 2500,
    retailPriceMinor: 19900,
    reorderThreshold: 50,
    trackerCapable: false,
  },
  {
    skuCode: "CY-CARD-METAL-BRUSHED-GLD",
    name: "CeleYou Brushed Gold Hybrid Metal Card (NTAG215)",
    category: "metal",
    variant: "Brushed Gold Hybrid",
    material: "Stainless Steel + PVC Insert",
    color: "Gold",
    chipSpec: "NTAG215 (504 bytes)",
    unitCostMinor: 9500,
    retailPriceMinor: 49900,
    reorderThreshold: 20,
    trackerCapable: false,
  },
  {
    skuCode: "CY-CARD-TRACK-PRO",
    name: "CeleYou Track Smart Card (Optional BLE Finder + NFC)",
    category: "tracker",
    variant: "Track Edition",
    material: "Composite Polycarbonate",
    color: "Slate",
    chipSpec: "NTAG215 + Independent BLE Tracker",
    unitCostMinor: 18500,
    retailPriceMinor: 79900,
    reorderThreshold: 15,
    trackerCapable: true,
  },
  {
    skuCode: "CY-TAG-STICKER-213",
    name: "CeleYou Epoxy NFC Sticker Tag (NTAG213)",
    category: "sticker",
    variant: "25mm Round Epoxy",
    material: "Epoxy",
    color: "Teal / Black",
    chipSpec: "NTAG213 (144 bytes)",
    unitCostMinor: 1200,
    retailPriceMinor: 9900,
    reorderThreshold: 100,
    trackerCapable: false,
  },
] as const;

let baselineEnsuredForDbUrl: string | null = null;

export async function ensureProductionHubBaselineDefaults() {
  const currentUrl = process.env.DATABASE_URL ?? "__default__";
  if (baselineEnsuredForDbUrl === currentUrl) return;
  for (const hw of CANDIDATE_HARDWARE) {
    await prisma.hardwareCompatibility.upsert({
      where: {
        manufacturer_model_adapterType: {
          manufacturer: hw.manufacturer,
          model: hw.model,
          adapterType: hw.adapterType,
        },
      },
      update: {},
      create: { ...hw },
    });
  }

  // Databases seeded before the claims were corrected still carry inferred chip/OS claims for this reader.
  // Refresh only the descriptive claim fields, and only while the row is still SDK_REQUIRED (an administrator
  // who has verified or reclassified it is never overwritten).
  const nuvoton = CANDIDATE_HARDWARE.find((h) => "productId" in h && h.productId === "8020");
  if (nuvoton) {
    await prisma.hardwareCompatibility.updateMany({
      where: { vendorId: "0416", productId: "8020", compatibilityStatus: "SDK_REQUIRED" },
      data: {
        driverRequirements: nuvoton.driverRequirements,
        osSupportJson: nuvoton.osSupportJson,
        connectionProtocol: nuvoton.connectionProtocol,
        supportedChipsJson: nuvoton.supportedChipsJson,
        knownLimitations: nuvoton.knownLimitations,
      },
    });
  }

  await prisma.printArtworkProfile.upsert({
    where: { name: "Standard ISO/IEC 7810 ID-1 (300 DPI)" },
    update: {},
    create: {
      name: "Standard ISO/IEC 7810 ID-1 (300 DPI)",
      supplierName: "CeleYou House Print Spec",
      cardOrientation: "LANDSCAPE",
      widthMm: STANDARD_ID1_CARD_DIMENSIONS_MM.widthMm,
      heightMm: STANDARD_ID1_CARD_DIMENSIONS_MM.heightMm,
      bleedMm: 2.0,
      safeMarginMm: 3.0,
      cornerRadiusMm: STANDARD_ID1_CARD_DIMENSIONS_MM.cornerRadiusMm,
      dpi: 300,
      profileConfigJson: JSON.stringify({
        colorSpace: "RGB-to-CMYK-prep",
        qrMinimumSizeMm: 14,
        qrQuietZoneModules: 4,
      }),
      isDefault: true,
      isActive: true,
    },
  });

  for (const sku of DEFAULT_SKUS) {
    await prisma.productSku.upsert({
      where: { skuCode: sku.skuCode },
      update: {},
      create: { ...sku, currency: "GHS", isActive: true },
    });
  }
  baselineEnsuredForDbUrl = currentUrl;
}
