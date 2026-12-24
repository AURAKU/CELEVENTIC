import { NextResponse } from "next/server";
import {
  getCeleFindTrustedShareStore,
  listCeleFindSharesForOwner,
  listCeleFindSharesForTrusted,
} from "@/services/celefind/trusted-share.service";
import { requireCeleFindDeviceOwner } from "../guard";

export const dynamic = "force-dynamic";

/** Active shares owned by or granted to the signed-in person. No coordinates. */
export async function GET() {
  const actor = await requireCeleFindDeviceOwner();
  if (!actor.ok) return actor.response;

  const store = getCeleFindTrustedShareStore();
  return NextResponse.json({
    success: true,
    data: {
      liveTracking: false,
      locationStored: false,
      owned: listCeleFindSharesForOwner(actor.ownerUserId, store),
      sharedWithMe: listCeleFindSharesForTrusted(actor.ownerUserId, store),
    },
  });
}
