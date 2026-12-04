/**
 * CeleFind explicit device capability manifest, location provenance model, and
 * privacy-bounded browser location cache contract.
 *
 * HARDWARE HONESTY INVARIANT:
 * Standard passive NTAG213 cards DO NOT have GPS, Bluetooth, battery, speaker,
 * or Apple Find My / Google Find Hub capabilities. Capabilities are never
 * inferred from product names or USB descriptors.
 */

export type CapabilityStatus = "VERIFIED" | "UNSUPPORTED" | "UNVERIFIED" | "UNAVAILABLE";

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
  category: AccessoryCategory;
  passiveNfc: CapabilityStatus;
  qrRecovery: CapabilityStatus;
  remoteProfileDeactivation: CapabilityStatus;
  bleNearbyDiscovery: CapabilityStatus;
  audibleAlert: CapabilityStatus;
  batteryTelemetry: CapabilityStatus;
  chargingTelemetry: CapabilityStatus;
  precisionFindingUwb: CapabilityStatus;
  gps: CapabilityStatus;
  cellular: CapabilityStatus;
  firmwareManagement: CapabilityStatus;
  appleFindMy: CapabilityStatus;
  googleFindHub: CapabilityStatus;
  manufacturerNetwork: CapabilityStatus;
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
 * Authoritative manifest for a confirmed passive NXP NTAG213 CeleYou card.
 */
export function buildPassiveNtag213Manifest(
  category: "CELEYOU_CARD" | "CELEYOU_METAL" | "CELEYOU_BADGE" | "CELEYOU_RING" = "CELEYOU_CARD",
  hasPrintedQr = true
): DeviceCapabilityManifest {
  return {
    category,
    passiveNfc: "VERIFIED",
    qrRecovery: hasPrintedQr ? "VERIFIED" : "UNSUPPORTED",
    remoteProfileDeactivation: "VERIFIED",
    bleNearbyDiscovery: "UNSUPPORTED",
    audibleAlert: "UNSUPPORTED",
    batteryTelemetry: "UNSUPPORTED",
    chargingTelemetry: "UNSUPPORTED",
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
