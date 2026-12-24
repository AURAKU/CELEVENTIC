import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { ECOSYSTEM_CAPABILITIES, capabilityLaneLabel } from "@/lib/ecosystem/capability-matrix";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({
    success: true,
    data: {
      items: ECOSYSTEM_CAPABILITIES.map((row) => ({
        ...row,
        label: capabilityLaneLabel(row.lane),
      })),
    },
  });
}
