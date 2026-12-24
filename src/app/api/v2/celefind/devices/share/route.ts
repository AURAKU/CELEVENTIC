import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { createPrismaCeleFindDeviceRepository } from "@/services/celefind/devices.repository";
import {
  getCeleFindTrustedShareStore,
  revokeCeleFindDeviceShare,
  shareCeleFindDevice,
} from "@/services/celefind/trusted-share.service";
import { deviceJson, readDeviceBody, requireCeleFindDeviceOwner } from "../guard";

export const dynamic = "force-dynamic";

/** Owner grants or revokes a trusted person. Location is never copied. */
export async function POST(req: Request) {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const limited = await rateLimit(`celefind:share:${actor.ownerUserId}`, 20, 60 * 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many share attempts. Try again later." }, { status: 429 });
  }

  const parsed = await readDeviceBody(req);
  if (!parsed.ok) return parsed.response;

  const repo = createPrismaCeleFindDeviceRepository();
  const store = getCeleFindTrustedShareStore();
  const revoke = parsed.body.revoke === true || parsed.body.revoke === "true";
  const data = revoke
    ? await revokeCeleFindDeviceShare(
        {
          ownerUserId: actor.ownerUserId,
          deviceId: parsed.body.deviceId,
          trustedUserId: parsed.body.trustedUserId,
        },
        repo,
        store
      )
    : await shareCeleFindDevice(
        {
          ownerUserId: actor.ownerUserId,
          deviceId: parsed.body.deviceId,
          trustedUserId: parsed.body.trustedUserId,
          confirm: parsed.body.confirm,
        },
        repo,
        store
      );
  return deviceJson(data);
}
