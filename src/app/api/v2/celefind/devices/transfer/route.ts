import { createPrismaCeleFindDeviceRepository } from "@/services/celefind/devices.repository";
import { transferCeleFindDevice } from "@/services/celefind/devices.service";
import { deviceJson, readDeviceBody, requireCeleFindDeviceOwner } from "../guard";

export const dynamic = "force-dynamic";

/**
 * Signed-in owner previews or confirms a transfer.
 * Without boolean confirm true, nothing is written. No location is copied.
 */
export async function POST(req: Request) {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const parsed = await readDeviceBody(req);
  if (!parsed.ok) return parsed.response;

  const data = await transferCeleFindDevice(
    {
      ownerUserId: actor.ownerUserId,
      deviceId: parsed.body.deviceId,
      recipientUserId: parsed.body.recipientUserId,
      confirm: parsed.body.confirm,
    },
    createPrismaCeleFindDeviceRepository()
  );
  return deviceJson(data);
}
