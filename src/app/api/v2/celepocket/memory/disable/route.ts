import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  purge: z.boolean().optional(),
});

export async function POST(req: Request) {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      { error: "CelePocket preview is not enabled for this environment" },
      { status: 403 }
    );
  }
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = bodySchema.parse(await req.json().catch(() => ({})));
    const data = await celePocketMemoryService.disable(session.user.id, body.purge === true);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Disable failed" },
      { status: 400 }
    );
  }
}
