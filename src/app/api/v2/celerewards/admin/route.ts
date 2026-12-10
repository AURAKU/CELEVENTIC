import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { createPrismaCeleRewardsRepository } from "@/services/celerewards/points.repository";
import { listCeleRewardsAdminSummary } from "@/services/celerewards/points.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await listCeleRewardsAdminSummary(createPrismaCeleRewardsRepository());
  return NextResponse.json({ success: true, data });
}
