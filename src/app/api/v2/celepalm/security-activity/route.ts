import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { listPalmSecurityActivity } from "@/services/celepalm/palm-management.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || "20") || 20));
  const data = await listPalmSecurityActivity(session.user.id, page, limit);
  return NextResponse.json({
    success: true,
    data: {
      ...data,
      items: data.items.map((row) => ({
        id: row.id,
        kind: row.kind,
        detail: row.detail.slice(0, 120),
        createdAt: row.createdAt.toISOString(),
      })),
    },
  });
}