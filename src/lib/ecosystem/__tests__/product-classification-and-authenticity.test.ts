import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  buildCeleYouFindManifest,
  buildPassiveNtag213Manifest,
  CELEYOU_STANDARD_PASSIVE_FEATURES,
  classifyNfcDestinationMode,
  evaluateCommercialReleaseReadiness,
  resolveCeleFindUiFeatures,
  validateTrackingNetworkCompatibility,
  type HardwareVerificationMatrix,
} from "@/lib/ecosystem/device-capabilities";
import { buildPhysicalCardFilterWhere } from "@/services/celeyou-production/registry.service";

function walkTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walkTsFiles(full, out);
    } else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test("Restricted physical inspection UID and customer URL are NEVER hardcoded in application source code", () => {
  const srcDir = path.join(process.cwd(), "src");
  const files = walkTsFiles(srcDir);
  assert.ok(files.length > 50, "should scan application source tree");

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(
      !content.toUpperCase().includes("04:B6:1F:95:22:41:89"),
      `Restricted physical UID must not appear in application code: ${file}`
    );
    assert.ok(
      !content.toLowerCase().includes("owuraku-afari"),
      `Customer profile URL must not be hardcoded in application code: ${file}`
    );
  }
});

test("CELEYOU_STANDARD vs CELEYOU_FIND capability manifests strictly separate passive cards from tracking accessories and disallow unverified simultaneous Apple+Google", () => {
  const std = buildPassiveNtag213Manifest("CELEYOU_CARD", true);
  assert.equal(std.productClass, "CELEYOU_STANDARD");
  assert.equal(std.passiveNfc, "VERIFIED");
  assert.equal(std.qrRecovery, "VERIFIED");
  assert.equal(std.gps, "UNSUPPORTED");
  assert.equal(std.bleNearbyDiscovery, "UNSUPPORTED");
  assert.equal(std.batteryTelemetry, "UNSUPPORTED");
  assert.equal(std.audibleAlert, "UNSUPPORTED");
  assert.equal(std.wirelessCharging, "UNSUPPORTED");
  assert.equal(std.appleFindMy, "UNSUPPORTED");
  assert.equal(std.googleFindHub, "UNSUPPORTED");
  assert.equal(validateTrackingNetworkCompatibility(std).valid, true);

  const findApple = buildCeleYouFindManifest({
    trackingNetwork: "APPLE_FIND_MY",
    networkVerified: false,
  });
  assert.equal(findApple.productClass, "CELEYOU_FIND");
  assert.equal(findApple.appleFindMy, "UNVERIFIED");
  assert.equal(findApple.googleFindHub, "UNSUPPORTED");
  assert.equal(validateTrackingNetworkCompatibility(findApple).valid, true);

  // Assuming Apple Find My & Google Find Hub operate simultaneously without dual certification MUST fail
  const invalidDual = validateTrackingNetworkCompatibility({
    productClass: "CELEYOU_FIND",
    appleFindMy: "VERIFIED",
    googleFindHub: "VERIFIED",
  });
  assert.equal(invalidDual.valid, false);

  // Explicit independent dual certification evidence passes
  const validDual = validateTrackingNetworkCompatibility(
    {
      productClass: "CELEYOU_FIND",
      appleFindMy: "VERIFIED",
      googleFindHub: "VERIFIED",
    },
    { dualCertifiedEvidenceIds: ["APPLE-MFI-CERT-001", "GOOGLE-FMD-CERT-002"] }
  );
  assert.equal(validDual.valid, true);
});

test("Chip authenticity is strictly separated from NFC functionality across all 10 verification dimensions", () => {
  const invalidSigFunctionalCard: HardwareVerificationMatrix = {
    chipIdentification: "UNVERIFIED",
    manufacturerOriginalitySignature: "INVALID_SIGNATURE",
    nfcReadability: "VERIFIED",
    ndefCompatibility: "VERIFIED",
    nfcWritability: "UNVERIFIED",
    autoWriteReadbackVerification: "UNVERIFIED",
    qrVerification: "PENDING",
    smartphoneCompatibility: "VERIFIED",
    trackingNetworkCertification: "UNSUPPORTED",
    hardwareQcApproval: "PENDING",
  };

  const evalInvalid = evaluateCommercialReleaseReadiness(invalidSigFunctionalCard, true);
  // Invalid originality signature MUST NOT mark functional NFC as failed
  assert.equal(evalInvalid.nfcFunctional, true);
  // Functional NFC MUST NOT certify genuine NXP hardware
  assert.equal(evalInvalid.genuineNxpCertified, false);
  assert.equal(evalInvalid.requiresAdditionalInspection, true);
  assert.equal(evalInvalid.approvedForGenuineNxpCommercialRelease, false);

  const genuineVerifiedCard: HardwareVerificationMatrix = {
    ...invalidSigFunctionalCard,
    chipIdentification: "VERIFIED",
    manufacturerOriginalitySignature: "VERIFIED",
    nfcWritability: "VERIFIED",
    autoWriteReadbackVerification: "VERIFIED",
    qrVerification: "VERIFIED",
    hardwareQcApproval: "VERIFIED",
  };

  const evalGenuine = evaluateCommercialReleaseReadiness(genuineVerifiedCard, true);
  assert.equal(evalGenuine.nfcFunctional, true);
  assert.equal(evalGenuine.genuineNxpCertified, true);
  assert.equal(evalGenuine.requiresAdditionalInspection, false);
  assert.equal(evalGenuine.approvedForGenuineNxpCommercialRelease, true);
});

test("CeleFind capability-aware UI grants all 10 passive recovery features to CELEYOU_STANDARD and zero fabricated active tracking controls", () => {
  const std = buildPassiveNtag213Manifest("CELEYOU_CARD", true);
  const features = resolveCeleFindUiFeatures(std);

  assert.equal(features.passiveRecoveryFeatures.length, 10);
  for (const expected of CELEYOU_STANDARD_PASSIVE_FEATURES) {
    assert.ok(features.passiveRecoveryFeatures.includes(expected));
  }
  assert.deepEqual(features.activeTrackingFeatures, []);
  assert.equal(features.silentTapLocationCaptureAllowed, false);
});

test("Backward compatibility distinguishes legacy direct-profile NFC URLs from permanent per-device /n/{token} URLs", () => {
  const legacy = classifyNfcDestinationMode("https://www.celeventic.com/u/sample-member");
  assert.equal(legacy.mode, "LEGACY_DIRECT_PROFILE");
  assert.equal(legacy.supportsIndependentCardRevocation, false);
  assert.equal(legacy.supportsPerDeviceRecoveryIdentification, false);

  const permanent = classifyNfcDestinationMode("https://www.celeventic.com/n/tok_9a8b7c6d5e4f3a2b");
  assert.equal(permanent.mode, "PERMANENT_DEVICE_TOKEN");
  assert.equal(permanent.supportsIndependentCardRevocation, true);
  assert.equal(permanent.supportsPerDeviceRecoveryIdentification, true);
});

test("Production Hub inventory filter builder supports all 9 required filter dimensions cleanly", () => {
  const where = buildPhysicalCardFilterWhere({
    productClass: "CELEYOU_STANDARD",
    chipset: "NTAG213",
    manufacturer: "NXP",
    supplierId: "sup_001",
    batchId: "batch_001",
    authenticityStatus: "INVALID_SIGNATURE",
    verificationStatus: "VERIFIED",
    trackerCapable: false,
    qualityStatus: "PENDING",
  });

  assert.equal(where.productClass, "CELEYOU_STANDARD");
  assert.deepEqual(where.chipTechnology, { contains: "NTAG213" });
  assert.deepEqual(where.chipManufacturer, { contains: "NXP" });
  assert.deepEqual(where.inventoryLot, { supplierId: "sup_001" });
  assert.equal(where.productionBatchId, "batch_001");
  assert.equal(where.authenticityStatus, "INVALID_SIGNATURE");
  assert.equal(where.verificationStatus, "VERIFIED");
  assert.deepEqual(where.sku, { trackerCapable: false });
  assert.equal(where.qualityStatus, "PENDING");
  assert.equal(where.isSimulatedData, false);
});
