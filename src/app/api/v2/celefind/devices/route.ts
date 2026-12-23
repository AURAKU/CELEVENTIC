import { NextResponse } from "next/server";
import { createPrismaCeleFindDeviceRepository } from "@/services/celefind/devices.repository";
import { listCeleFindDevices, registerCeleFindDevice } from "@/services/celefind/devices.service";
import { deviceJson, readDeviceBody, requireCeleFindDeviceOwner } from "./guard";

export const dynamic = "force-dynamic";

/** The signed-in owner's ACTIVE devices. Each class reading is unavailable. */
export async function GET(req: Request) {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const data = await listCeleFindDevices(actor.ownerUserId, createPrismaCeleFindDeviceRepository(), {
    page: new URL(req.url).searchParams.get("page"),
  });
  return NextResponse.json({ success: true, data });
}

/** Signed-in owner registers a device they own. No location is accepted. */
export async function POST(req: Request) {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const parsed = await readDeviceBody(req);
  if (!parsed.ok) return parsed.response;

  const data = await registerCeleFindDevice(
    {
      ownerUserId: actor.ownerUserId,
      deviceClass: parsed.body.deviceClass,
      displayName: parsed.body.displayName,
    },
    createPrismaCeleFindDeviceRepository()
  );
  return deviceJson(data);
}
