import { NextRequest, NextResponse } from "next/server";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { getWorkstationContext } from "@/services/celeyou-production/encoding.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await getWorkstationContext({
      customerSearch: url.searchParams.get("customerSearch"),
      customerPage: url.searchParams.get("customerPage"),
      customerLimit: url.searchParams.get("customerLimit"),
      cardSearch: url.searchParams.get("cardSearch"),
      cardPage: url.searchParams.get("cardPage"),
      cardLimit: url.searchParams.get("cardLimit"),
      customerUserId: url.searchParams.get("customerUserId"),
      jobPage: url.searchParams.get("jobPage"),
      jobLimit: url.searchParams.get("jobLimit"),
      opPage: url.searchParams.get("opPage"),
      opLimit: url.searchParams.get("opLimit"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
