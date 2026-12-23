import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCeleFindRecoveryRepository } from "@/services/celefind/recovery.repository";
import {
  listCeleFindRecovery,
  recoveryActorId,
  recoveryRequestHasLocation,
  setCeleFindRecoveryMark,
} from "@/services/celefind/recovery.service";

export const dynamic = "force-dynamic";

/** Owner's cards and stored marks. No location is included. */
export async function GET() {
  const session = await getSession();
  const ownerUserId = recoveryActorId(session?.user?.id);
  if (!ownerUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await listCeleFindRecovery(ownerUserId, createPrismaCeleFindRecoveryRepository());
  return NextResponse.json({ success: true, data });
}

/** Signed-in owner marks their own card missing or recovered. */
export async function POST(req: Request) {
  const session = await getSession();
  const ownerUserId = recoveryActorId(session?.user?.id);
  if (!ownerUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (recoveryRequestHasLocation(body)) {
    return NextResponse.json({ error: "A recovery mark does not accept a location." }, { status: 400 });
  }
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const data = await setCeleFindRecoveryMark(
    {
      ownerUserId,
      cardId: raw.cardId,
      status: raw.action,
    },
    createPrismaCeleFindRecoveryRepository()
  );
  return NextResponse.json(
    { success: data.httpStatus === 200, data },
    { status: data.httpStatus }
  );
}
