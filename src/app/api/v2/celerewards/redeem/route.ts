import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCeleRewardsRepository } from "@/services/celerewards/points.repository";
import { requestCeleRewardsRedemption } from "@/services/celerewards/points.service";

export const dynamic = "force-dynamic";

/** Rejects a redemption when the points balance is zero. Does not move GHS. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const data = await requestCeleRewardsRedemption(
    {
      userId: session.user.id,
      points: raw.points,
      idempotencyKey: raw.idempotencyKey,
    },
    createPrismaCeleRewardsRepository()
  );
  return NextResponse.json({ success: data.accepted, data }, { status: data.httpStatus });
}