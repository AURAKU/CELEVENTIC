/**
 * CeleFind device classes inside CeleYou.
 * A class describes what hardware would be required. It never supplies a location,
 * Bluetooth sighting, GPS fix, sound, or battery reading.
 */

export const CELEFIND_DEVICE_CLASSES = [
  { id: "CELEYOU_STANDARD", label: "Standard passive card", premium: false, tracking: "unsupported" },
  { id: "CELEYOU_TRACKING_CARD", label: "Tracking card", premium: true, tracking: "unverified" },
  { id: "BLUETOOTH_ACCESSORY", label: "Bluetooth accessory", premium: true, tracking: "unverified" },
  { id: "GPS_ACCESSORY", label: "GPS accessory", premium: true, tracking: "unverified" },
  { id: "KEY_TRACKER", label: "Key tracker", premium: true, tracking: "unverified" },
  { id: "LUGGAGE_TRACKER", label: "Luggage tracker", premium: true, tracking: "unverified" },
  { id: "VEHICLE_TRACKER", label: "Vehicle tracker", premium: true, tracking: "unverified" },
  { id: "OTHER_CONNECTED", label: "Other connected device", premium: true, tracking: "unverified" },
] as const;

export type CeleFindDeviceClassId = (typeof CELEFIND_DEVICE_CLASSES)[number]["id"];

const CLASS_IDS = new Set<string>(CELEFIND_DEVICE_CLASSES.map((item) => item.id));

export function isCeleFindDeviceClass(value: string): value is CeleFindDeviceClassId {
  return CLASS_IDS.has(value);
}

/** No class returns a coordinate. Certified networks stay unavailable. */
export function celefindLocationReading(deviceClass: string): {
  available: false;
  latitude: null;
  longitude: null;
  source: "UNAVAILABLE";
  reason: string;
} {
  const known = isCeleFindDeviceClass(deviceClass);
  const reason = !known
    ? "Unknown CeleFind device class. No location is stored."
    : deviceClass === "CELEYOU_STANDARD"
      ? "A standard passive card has no tracking hardware. No location is stored."
      : "This device class is not certified. CeleFind does not fabricate a GPS, Bluetooth, or network reading.";
  return { available: false, latitude: null, longitude: null, source: "UNAVAILABLE", reason };
}
