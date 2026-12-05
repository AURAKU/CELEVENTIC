import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      { error: "CelePocket preview is not enabled for this environment" },
      { status: 403 }
    );
  }
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const data = await celePocketMemoryService.exportAll(session.user.id);
  return NextResponse.json({ success: true, data });
}
