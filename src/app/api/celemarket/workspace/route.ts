import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  readCeleMarketWorkspace,
  switchCeleMarketMode,
  updateCeleMarketRoles,
} from "@/services/celemarket/workspace.service";
import { CELEMARKET_ROLES } from "@/lib/ecosystem/celemarket-identity";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await readCeleMarketWorkspace(session.user.id);
  return NextResponse.json({ success: true, data });
}

const patchSchema = z.object({
  roles: z.array(z.enum(CELEMARKET_ROLES)).optional(),
  mode: z.enum(["shopping", "workspace"]).optional(),
  businessId: z.string().max(80).nullable().optional(),
});

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = patchSchema.parse(await req.json());
    if (body.roles) await updateCeleMarketRoles(session.user.id, body.roles);
    if (body.mode) await switchCeleMarketMode(session.user.id, body.mode, body.businessId);
    const data = await readCeleMarketWorkspace(session.user.id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Workspace update failed" },
      { status: 400 }
    );
  }
}
