/**
 * Capability-based CeleFind hardware adapter.
 * Certified networks, sound, battery, and location stay refused until a
 * signed supplier protocol and commercial agreement exist.
 */

import { refuseCeleFindDeviceRequest } from "@/services/celefind/devices.service";

export const CELEFIND_HARDWARE_CAPABILITIES = [
  "sound",
  "battery",
  "proximity",
  "geofence",
  "apple",
  "android",
  "location",
] as const;

export type CeleFindHardwareCapability = (typeof CELEFIND_HARDWARE_CAPABILITIES)[number];

export type CeleFindHardwareAdapter = {
  id: "unconfigured";
  certified: false;
  liveLocation: false;
  invoke(capability: CeleFindHardwareCapability): ReturnType<typeof refuseCeleFindDeviceRequest>;
};

export function getCeleFindHardwareAdapter(): CeleFindHardwareAdapter {
  return {
    id: "unconfigured",
    certified: false,
    liveLocation: false,
    invoke(capability) {
      return refuseCeleFindDeviceRequest(capability);
    },
  };
}
