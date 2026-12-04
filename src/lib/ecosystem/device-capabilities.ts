/**
 * CeleFind explicit device capability manifest, physical product classification
 * (`CELEYOU_STANDARD` vs `CELEYOU_FIND`), independent 10-dimension hardware
 * verification & chip authenticity model, location provenance, and
 * privacy-bounded browser location cache contract.
 *
 * HARDWARE HONESTY INVARIANTS:
 * 1. Standard passive NTAG213 cards (`CELEYOU_STANDARD`) DO NOT have GPS,
 *    Bluetooth, battery, speaker, wireless charging, or Apple Find My /
 *    Google Find Hub capabilities. Capabilities are never inferred from
 *    product names or USB descriptors.
 * 2. Chip authenticity (`manufacturerOriginalitySignature`) is strictly
 *    separate from NFC functionality (`nfcReadability`, `ndefCompatibility`,
 *    `nfcWritability`): an INVALID_SIGNATURE does not fail NFC functionality,
 *    and functional NFC does not certify genuine NXP silicon.
 * 3. Apple Find My and Google Find Hub are NEVER assumed to operate
 *    simultaneously on the same `CELEYOU_FIND` hardware without independent
 *    dual-certification evidence.
 */

export type CapabilityStatus = "VERIFIED" | "UNSUPPORTED" | "UNVERIFIED" | "UNAVAILABLE";

export type CeleYouProductClass = "CELEYOU_STANDARD" | "CELEYOU_FIND";

export type ChipAuthenticityStatus =
  | "VERIFIED"
  | "INVALID_SIGNATURE"
  | "UNVERIFIED"
  | "UNSUPPORTED";

export type HardwareVerificationDimensionStatus =
  | "VERIFIED"
  | "FAILED"
  | "INVALID_SIGNATURE"
  | "UNVERIFIED"
  | "UNSUPPORTED"
  | "PENDING";

export type TrackingNetworkKind =
  | "NONE"
  | "APPLE_FIND_MY"
  | "GOOGLE_FIND_HUB"
  | "MANUFACTURER_NETWORK";

export type NfcDestinationMode = "PERMANENT_DEVICE_TOKEN" | "LEGACY_DIRECT_PROFILE";

export type AccessoryCategory =
  | "CELEYOU_CARD"
  | "CELEYOU_METAL"
  | "CELEYOU_FIND_CARD"
  | "CELEYOU_RING"
  | "CELEYOU_TAG"
  | "CELEYOU_KEY"
  | "CELEYOU_BAND"
  | "CELEYOU_BADGE"
  | "CELEYOU_PET"
  | "CELEYOU_CONNECT_WORKSTATION";

export interface DeviceCapabilityManifest {
  productClass: CeleYouProductClass;
  category: AccessoryCategory;
  passiveNfc: CapabilityStatus;
  qrRecovery: CapabilityStatus;
  remoteProfileDeactivation: CapabilityStatus;
  bleNearbyDiscovery: CapabilityStatus;
  audibleAlert: CapabilityStatus;
  batteryTelemetry: CapabilityStatus;
  chargingTelemetry: CapabilityStatus;
  wirelessCharging: CapabilityStatus;
  precisionFindingUwb: CapabilityStatus;
  gps: CapabilityStatus;
  cellular: CapabilityStatus;
  firmwareManagement: CapabilityStatus;
  appleFindMy: CapabilityStatus;
  googleFindHub: CapabilityStatus;
  manufacturerNetwork: CapabilityStatus;
}

/**
 * Independent 10-dimension hardware verification matrix separating chip
 * identification & manufacturer originality signature from NFC functionality
 * and tracking-network certification.
 */
export interface HardwareVerificationMatrix {
  chipIdentification: HardwareVerificationDimensionStatus;
  manufacturerOriginalitySignature: ChipAuthenticityStatus;
  nfcReadability: HardwareVerificationDimensionStatus;
  ndefCompatibility: HardwareVerificationDimensionStatus;
  nfcWritability: HardwareVerificationDimensionStatus;
  autoWriteReadbackVerification: HardwareVerificationDimensionStatus;
  qrVerification: HardwareVerificationDimensionStatus;
  smartphoneCompatibility: HardwareVerificationDimensionStatus;
  trackingNetworkCertification: HardwareVerificationDimensionStatus;
  hardwareQcApproval: HardwareVerificationDimensionStatus;
}

export interface CommercialReleaseEvaluation {
  nfcFunctional: boolean;
  genuineNxpCertified: boolean;
  requiresAdditionalInspection: boolean;
  approvedForGenuineNxpCommercialRelease: boolean;
  reasons: string[];
}

/**
 * Evaluates commercial release readiness while strictly separating chip
 * authenticity from NFC functionality.
 */
export function evaluateCommercialReleaseReadiness(
  matrix: HardwareVerificationMatrix,
  specRequiresGenuineNxp = true
): CommercialReleaseEvaluation {
  const reasons: string[] = [];

  const nfcFunctional =
    matrix.nfcReadability === "VERIFIED" &&
    matrix.ndefCompatibility === "VERIFIED" &&
    matrix.nfcWritability !== "FAILED";

  if (!nfcFunctional) {
    reasons.push("NFC readability, NDEF compatibility, or writability is not verified/passing.");
  }

  const genuineNxpCertified = matrix.manufacturerOriginalitySignature === "VERIFIED";
  let requiresAdditionalInspection = false;

  if (matrix.manufacturerOriginalitySignature === "INVALID_SIGNATURE") {
    requiresAdditionalInspection = true;
    reasons.push(
      "Originality signature is INVALID_SIGNATURE; additional supplier & hardware inspection is required before approving under a genuine NXP specification."
    );
  } else if (matrix.manufacturerOriginalitySignature === "UNVERIFIED" && specRequiresGenuineNxp) {
    requiresAdditionalInspection = true;
    reasons.push("Manufacturer originality signature has not been verified.");
  }

  if (matrix.hardwareQcApproval !== "VERIFIED") {
    reasons.push("Hardware QC approval is not yet VERIFIED.");
  }

  const approvedForGenuineNxpCommercialRelease =
    nfcFunctional &&
    matrix.hardwareQcApproval === "VERIFIED" &&
    (!specRequiresGenuineNxp || genuineNxpCertified);

  return {
    nfcFunctional,
    genuineNxpCertified,
    requiresAdditionalInspection,
    approvedForGenuineNxpCommercialRelease,
    reasons,
  };
}

/**
 * Enforces that a single `CELEYOU_FIND` SKU does not assume Apple Find My and
 * Google Find Hub operate simultaneously without explicit independent dual
 * certification records.
 */
export function validateTrackingNetworkCompatibility(
  manifest: Pick<DeviceCapabilityManifest, "productClass" | "appleFindMy" | "googleFindHub">,
  options?: { dualCertifiedEvidenceIds?: readonly string[] }
): { valid: boolean; reason?: string } {
  if (manifest.productClass === "CELEYOU_STANDARD") {
    if (manifest.appleFindMy === "VERIFIED" || manifest.googleFindHub === "VERIFIED") {
      return {
        valid: false,
        reason: "CELEYOU_STANDARD passive NFC cards cannot claim Apple Find My or Google Find Hub.",
      };
    }
    return { valid: true };
  }

  const bothVerified =
    manifest.appleFindMy === "VERIFIED" && manifest.googleFindHub === "VERIFIED";
  if (bothVerified) {
    const hasDualCert = (options?.dualCertifiedEvidenceIds?.length ?? 0) >= 2;
    if (!hasDualCert) {
      return {
        valid: false,
        reason:
          "Do not assume Apple Find My and Google Find Hub operate simultaneously on the same hardware without independent dual-certification evidence.",
      };
    }
  }
  return { valid: true };
}

export type CeleFindPassiveRecoveryFeature =
  | "device_registration"
  | "lost_mode"
  | "anonymous_finder_contact"
  | "voluntary_finder_location"
  | "notify_when_found"
  | "mark_as_recovered"
  | "nfc_token_revocation"
  | "replacement_request"
  | "ownership_transfer"
  | "recovery_history";

export type CeleFindActiveTrackingFeature =
  | "live_gps_location"
  | "battery_telemetry"
  | "bluetooth_nearby_discovery"
  | "audible_alert"
  | "precision_proximity_distance"
  | "apple_find_my_handoff"
  | "google_find_hub_handoff";

export const CELEYOU_STANDARD_PASSIVE_FEATURES: readonly CeleFindPassiveRecoveryFeature[] = [
  "device_registration",
  "lost_mode",
  "anonymous_finder_contact",
  "voluntary_finder_location",
  "notify_when_found",
  "mark_as_recovered",
  "nfc_token_revocation",
  "replacement_request",
  "ownership_transfer",
  "recovery_history",
] as const;

/**
 * Computes exact CeleFind UI feature eligibility for a card/accessory so
 * passive NFC cards NEVER render fabricated live GPS, battery percentages,
 * Bluetooth connectivity, proximity distances, or unsupported tracking controls.
 */
export function resolveCeleFindUiFeatures(manifest: DeviceCapabilityManifest): {
  passiveRecoveryFeatures: readonly CeleFindPassiveRecoveryFeature[];
  activeTrackingFeatures: CeleFindActiveTrackingFeature[];
  silentTapLocationCaptureAllowed: false;
} {
  const activeTrackingFeatures: CeleFindActiveTrackingFeature[] = [];
  if (manifest.productClass === "CELEYOU_FIND") {
    if (manifest.gps === "VERIFIED") activeTrackingFeatures.push("live_gps_location");
    if (manifest.batteryTelemetry === "VERIFIED") activeTrackingFeatures.push("battery_telemetry");
    if (manifest.bleNearbyDiscovery === "VERIFIED") activeTrackingFeatures.push("bluetooth_nearby_discovery");
    if (manifest.audibleAlert === "VERIFIED") activeTrackingFeatures.push("audible_alert");
    if (manifest.precisionFindingUwb === "VERIFIED") activeTrackingFeatures.push("precision_proximity_distance");
    if (manifest.appleFindMy === "VERIFIED") activeTrackingFeatures.push("apple_find_my_handoff");
    if (manifest.googleFindHub === "VERIFIED") activeTrackingFeatures.push("google_find_hub_handoff");
  }
  return {
    passiveRecoveryFeatures: CELEYOU_STANDARD_PASSIVE_FEATURES,
    activeTrackingFeatures,
    // Non-negotiable privacy invariant: never capture visitor location automatically on NFC tap
    silentTapLocationCaptureAllowed: false,
  };
}

/**
 * Classifies an NFC destination URL to enforce backward compatibility for
 * legacy direct-profile cards while accurately communicating physical-card
 * revocation & recovery capabilities.
 */
export function classifyNfcDestinationMode(url: string): {
  mode: NfcDestinationMode;
  supportsIndependentCardRevocation: boolean;
  supportsPerDeviceRecoveryIdentification: boolean;
  note: string;
} {
  try {
    const parsed = new URL(url.trim());
    if (/^\/n\/[A-Za-z0-9_-]{8,128}\/?$/.test(parsed.pathname)) {
      return {
        mode: "PERMANENT_DEVICE_TOKEN",
        supportsIndependentCardRevocation: true,
        supportsPerDeviceRecoveryIdentification: true,
        note: "Permanent per-device NFC token supports independent physical-card revocation and Lost Mode recovery identification.",
      };
    }
  } catch {
    // Fall through to legacy classification
  }
  return {
    mode: "LEGACY_DIRECT_PROFILE",
    supportsIndependentCardRevocation: false,
    supportsPerDeviceRecoveryIdentification: false,
    note: "Direct-profile URL remains backward-compatible and functional, but cannot provide independent physical-card revocation or recovery identification without migration to a per-device /n/{token}.",
  };
}

export type LocationObservationSource =
  | "VERIFIED_HARDWARE"
  | "LAST_KNOWN"
  | "OWNER_REPORTED"
  | "VOLUNTARY_FINDER_REPORT"
  | "NEARBY_BLE"
  | "EXTERNAL_FINDING_NETWORK_HANDOFF"
  | "UNAVAILABLE";

export type LocationFreshnessState =
  | "LIVE_NEARBY"
  | "RECENT"
  | "LAST_KNOWN"
  | "STALE"
  | "UNAVAILABLE"
  | "UNVERIFIED";

export interface LocationObservationContract {
  observationId: string;
  accessoryId: string;
  source: LocationObservationSource;
  capturedAtIso: string;
  accuracyMeters: number | null;
  authorizationContext: "OWNER" | "SHARED_GRANT" | "VOLUNTARY_FINDER";
}

/**
 * Authoritative manifest for a confirmed passive NXP NTAG213 `CELEYOU_STANDARD` card.
 */
export function buildPassiveNtag213Manifest(
  category: "CELEYOU_CARD" | "CELEYOU_METAL" | "CELEYOU_BADGE" | "CELEYOU_RING" = "CELEYOU_CARD",
  hasPrintedQr = true
): DeviceCapabilityManifest {
  return {
    productClass: "CELEYOU_STANDARD",
    category,
    passiveNfc: "VERIFIED",
    qrRecovery: hasPrintedQr ? "VERIFIED" : "UNSUPPORTED",
    remoteProfileDeactivation: "VERIFIED",
    bleNearbyDiscovery: "UNSUPPORTED",
    audibleAlert: "UNSUPPORTED",
    batteryTelemetry: "UNSUPPORTED",
    chargingTelemetry: "UNSUPPORTED",
    wirelessCharging: "UNSUPPORTED",
    precisionFindingUwb: "UNSUPPORTED",
    gps: "UNSUPPORTED",
    cellular: "UNSUPPORTED",
    firmwareManagement: "UNSUPPORTED",
    appleFindMy: "UNSUPPORTED",
    googleFindHub: "UNSUPPORTED",
    manufacturerNetwork: "UNSUPPORTED",
  };
}

/**
 * Baseline manifest builder for a `CELEYOU_FIND` tracking-enabled accessory.
 * Every active tracking capability defaults to `UNVERIFIED` (or `UNSUPPORTED`)
 * until independently verified hardware & certification evidence is recorded.
 */
export function buildCeleYouFindManifest(options: {
  category?: "CELEYOU_FIND_CARD" | "CELEYOU_TAG" | "CELEYOU_KEY" | "CELEYOU_PET";
  trackingNetwork: Exclude<TrackingNetworkKind, "NONE">;
  networkVerified?: boolean;
  audibleAlert?: CapabilityStatus;
  batteryTelemetry?: CapabilityStatus;
  wirelessCharging?: CapabilityStatus;
  bleNearbyDiscovery?: CapabilityStatus;
}): DeviceCapabilityManifest {
  const netStatus: CapabilityStatus = options.networkVerified ? "VERIFIED" : "UNVERIFIED";
  return {
    productClass: "CELEYOU_FIND",
    category: options.category ?? "CELEYOU_FIND_CARD",
    passiveNfc: "UNVERIFIED",
    qrRecovery: "VERIFIED",
    remoteProfileDeactivation: "VERIFIED",
    bleNearbyDiscovery: options.bleNearbyDiscovery ?? "UNVERIFIED",
    audibleAlert: options.audibleAlert ?? "UNVERIFIED",
    batteryTelemetry: options.batteryTelemetry ?? "UNVERIFIED",
    chargingTelemetry: "UNVERIFIED",
    wirelessCharging: options.wirelessCharging ?? "UNVERIFIED",
    precisionFindingUwb: "UNSUPPORTED",
    gps: "UNSUPPORTED",
    cellular: "UNSUPPORTED",
    firmwareManagement: "UNVERIFIED",
    appleFindMy: options.trackingNetwork === "APPLE_FIND_MY" ? netStatus : "UNSUPPORTED",
    googleFindHub: options.trackingNetwork === "GOOGLE_FIND_HUB" ? netStatus : "UNSUPPORTED",
    manufacturerNetwork: options.trackingNetwork === "MANUFACTURER_NETWORK" ? netStatus : "UNSUPPORTED",
  };
}

/**
 * Classifies location freshness honestly without ever presenting stale or
 * voluntary finder reports as verified live hardware movement.
 */
export function classifyLocationFreshness(
  obs: Pick<LocationObservationContract, "source" | "capturedAtIso"> | null,
  nowMs = Date.now()
): LocationFreshnessState {
  if (!obs || obs.source === "UNAVAILABLE" || obs.source === "EXTERNAL_FINDING_NETWORK_HANDOFF") {
    return "UNAVAILABLE";
  }
  if (obs.source === "VOLUNTARY_FINDER_REPORT") {
    return "UNVERIFIED";
  }
  const capturedMs = Date.parse(obs.capturedAtIso);
  if (!Number.isFinite(capturedMs)) return "UNAVAILABLE";
  const ageMs = Math.max(0, nowMs - capturedMs);

  if (obs.source === "NEARBY_BLE" && ageMs <= 2 * 60 * 1000) return "LIVE_NEARBY";
  if (ageMs <= 60 * 60 * 1000) return "RECENT";
  if (ageMs <= 24 * 60 * 60 * 1000) return "LAST_KNOWN";
  return "STALE";
}

/**
 * Account-isolated, expiring in-memory/storage cache contract for authorized
 * client location state. Automatically purges expired entries and provides a
 * single mandatory wipe hook for logout, permission revocation, or transfer.
 */
export interface CachedAccessoryLocation {
  accountId: string;
  accessoryId: string;
  observation: LocationObservationContract;
  expiresAtMs: number;
}

export class AccountScopedLocationCache {
  private readonly store = new Map<string, CachedAccessoryLocation>();

  private key(accountId: string, accessoryId: string): string {
    return `${accountId}::${accessoryId}`;
  }

  set(
    accountId: string,
    accessoryId: string,
    observation: LocationObservationContract,
    ttlMinutes: number,
    nowMs = Date.now()
  ): void {
    if (ttlMinutes <= 0) return;
    const boundedMinutes = Math.min(60, ttlMinutes);
    this.store.set(this.key(accountId, accessoryId), {
      accountId,
      accessoryId,
      observation,
      expiresAtMs: nowMs + boundedMinutes * 60 * 1000,
    });
  }

  get(accountId: string, accessoryId: string, nowMs = Date.now()): LocationObservationContract | null {
    const k = this.key(accountId, accessoryId);
    const entry = this.store.get(k);
    if (!entry) return null;
    if (entry.accountId !== accountId || entry.expiresAtMs <= nowMs) {
      this.store.delete(k);
      return null;
    }
    return entry.observation;
  }

  purgeAccessory(accessoryId: string): void {
    for (const [k, v] of this.store.entries()) {
      if (v.accessoryId === accessoryId) this.store.delete(k);
    }
  }

  purgeAccount(accountId: string): void {
    for (const [k, v] of this.store.entries()) {
      if (v.accountId === accountId) this.store.delete(k);
    }
  }

  size(): number {
    return this.store.size;
  }
}
