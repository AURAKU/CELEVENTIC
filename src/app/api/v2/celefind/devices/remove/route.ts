import { createPrismaCeleFindDeviceRepository } from "@/services/celefind/devices.repository";
import { removeCeleFindDevice } from "@/services/celefind/devices.service";
import { deviceJson, readDeviceBody, requireCeleFindDeviceOwner } from "../guard";

export const dynamic = "force-dynamic";

/** Signed-in owner marks their own device REMOVED. A removed device is not listed. */
export async function POST(req: Request) {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const parsed = await readDeviceBody(req);
  if (!parsed.ok) return parsed.response;

  const data = await removeCeleFindDevice(
    { ownerUserId: actor.ownerUserId, deviceId: parsed.body.deviceId },
    createPrismaCeleFindDeviceRepository()
  );
  return deviceJson(data);
}
