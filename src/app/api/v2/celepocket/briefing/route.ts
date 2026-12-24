import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildCelePocketBriefing } from "@/services/celepocket/briefing.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await buildCelePocketBriefing(session.user.id);
  return NextResponse.json({ success: true, data });
}
