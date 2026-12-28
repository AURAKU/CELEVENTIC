import type { CapabilityManifest, HardwareCategory, HardwareProduct } from "./types";

/** Tracking networks stay false until certification evidence exists. */
export function unverifiedTrackingCapabilities(
  extras: Partial<CapabilityManifest> = {}
): CapabilityManifest {
  const {
    appleFindMy: _appleFindMy,
    googleFindHub: _googleFindHub,
    celeFindNetwork: _celeFindNetwork,
    electronicTracking: _electronicTracking,
    ...safeExtras
  } = extras;
  return {
    nfcCompatible: true,
    qr: true,
    chipEncoding: "NTAG215",
    celeFindPassive: true,
    battery: false,
    charging: false,
    soundAlerts: false,
    separationAlerts: false,
    waterResistance: null,
    materials: extras.materials ?? null,
    dimensions: extras.dimensions ?? null,
    warrantyMonths: extras.warrantyMonths ?? 12,
    activationRequired: true,
    verifiedNotes:
      extras.verifiedNotes ??
      "NFC tap and Smart QR are verified product features. Apple Find My, Google Find Hub, live GPS, battery, and sound stay unadvertised until certified hardware evidence is recorded.",
    ...safeExtras,
    appleFindMy: false,
    googleFindHub: false,
    celeFindNetwork: false,
    electronicTracking: false,
  };
}

export function advertisedCapabilities(product: HardwareProduct): string[] {
  const c = product.capabilities;
  const rows: string[] = [];
  if (c.nfcCompatible) rows.push("NFC tap-to-share");
  if (c.qr) rows.push("Smart QR");
  if (c.chipEncoding) rows.push(`Chip ${c.chipEncoding}`);
  if (c.celeFindPassive) rows.push("CeleFind passive lost-and-found");
  if (c.appleFindMy) rows.push("Apple Find My");
  if (c.googleFindHub) rows.push("Google Find Hub");
  if (c.celeFindNetwork) rows.push("CeleFind network tracking");
  if (c.battery) rows.push("Battery status");
  if (c.charging) rows.push("Charging");
  if (c.soundAlerts) rows.push("Sound alerts");
  if (c.separationAlerts) rows.push("Separation alerts");
  if (c.waterResistance) rows.push(`Water resistance ${c.waterResistance}`);
  return rows;
}

export function assertNoUnsupportedAdvertising(product: HardwareProduct): void {
  const c = product.capabilities;
  if (c.appleFindMy || c.googleFindHub || c.celeFindNetwork) {
    throw new Error(
      `${product.sku} cannot advertise Find My, Find Hub, or network tracking without certification evidence.`
    );
  }
  if (product.category === "tracking_nfc_card" || product.category === "tracking_accessory") {
    if (!c.celeFindPassive) {
      throw new Error(`${product.sku} tracking products must declare verified CeleFind passive recovery.`);
    }
  }
}

export function categoryRequiresPersonalization(category: HardwareCategory): boolean {
  return (
    category === "basic_nfc_card" ||
    category === "tracking_nfc_card" ||
    category === "corporate_custom"
  );
}
