/**
 * Duplicate-device prevention.
 *
 * One physical reader can be seen through several OS paths (e.g. a HID
 * enumeration and a raw USB interface), and older agent builds used unstable
 * transport ids (a macOS `DevSrvsID:` registry number or a `usb://bus:addr`
 * address that changes on every re-plug). Those produced several Hub rows for
 * one reader. This module is pure so it is unit-testable; the sync service
 * applies it inside the heartbeat transaction.
 *
 * It never invents identity: a report is only treated as a duplicate of a
 * stable report with the SAME vendor/product id on the SAME workstation, and
 * only for the USB-class adapters that can legitimately enumerate the same
 * physical reader twice. PC/SC readers are never merged.
 */

const USB_CLASS_ADAPTERS: ReadonlySet<string> = new Set(["usb-hid", "native-usb"]);

/** `hid://<vid>:<pid>:<serial>` — derived from the reader's own serial number. */
const STABLE_HID_TRANSPORT = /^hid:\/\/[0-9a-f]{4}:[0-9a-f]{4}:.+/i;
/** Ids that change when the device is re-plugged or re-enumerated. */
const UNSTABLE_TRANSPORT = /^(DevSrvsID:|usb:\/\/\d+:\d+:)/i;

export interface IdentityReport {
  adapterType: string;
  transportId: string;
  vendorId?: string | null;
  productId?: string | null;
}

export function isStableTransportId(transportId: string): boolean {
  return STABLE_HID_TRANSPORT.test(transportId);
}

export function isUnstableTransportId(transportId: string): boolean {
  return UNSTABLE_TRANSPORT.test(transportId);
}

const vidPid = (r: IdentityReport): string | null =>
  r.vendorId && r.productId ? `${r.vendorId.toLowerCase()}:${r.productId.toLowerCase()}` : null;

/**
 * Drop reports that are an unstable-path view of a reader which is also
 * reported with a stable identity in the same payload.
 */
export function dedupeReportedDevices<T extends IdentityReport>(devices: readonly T[]): T[] {
  const stableModels = new Set<string>();
  for (const d of devices) {
    const key = vidPid(d);
    if (key && USB_CLASS_ADAPTERS.has(d.adapterType) && isStableTransportId(d.transportId)) {
      stableModels.add(key);
    }
  }
  return devices.filter((d) => {
    const key = vidPid(d);
    if (!key || !USB_CLASS_ADAPTERS.has(d.adapterType)) return true;
    if (isStableTransportId(d.transportId)) return true;
    return !(isUnstableTransportId(d.transportId) && stableModels.has(key));
  });
}

export interface StoredIdentityRow extends IdentityReport {
  id: string;
  isConnected: boolean;
}

/**
 * Ids of stored (already disconnected) rows that are superseded by a stable
 * row for the same model on the same workstation. Connected rows are never
 * selected, and rows are only selected when their own id is provably unstable.
 */
export function selectSupersededDeviceIds(
  stored: readonly StoredIdentityRow[],
  reported: readonly IdentityReport[]
): string[] {
  const stableModels = new Set<string>();
  for (const d of reported) {
    const key = vidPid(d);
    if (key && USB_CLASS_ADAPTERS.has(d.adapterType) && isStableTransportId(d.transportId)) {
      stableModels.add(key);
    }
  }
  if (stableModels.size === 0) return [];
  return stored
    .filter((row) => {
      if (row.isConnected) return false;
      const key = vidPid(row);
      return (
        !!key &&
        USB_CLASS_ADAPTERS.has(row.adapterType) &&
        isUnstableTransportId(row.transportId) &&
        stableModels.has(key)
      );
    })
    .map((row) => row.id);
}
