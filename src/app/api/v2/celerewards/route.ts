import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCeleRewardsRepository } from "@/services/celerewards/points.repository";
import { listCeleRewardsBalance } from "@/services/celerewards/points.service";

export const dynamic = "force-dynamic";

/** Authenticated points balance. A new account is persisted at zero. */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await listCeleRewardsBalance(session.user.id, createPrismaCeleRewardsRepository());
  return NextResponse.json({ success: true, data });
}
