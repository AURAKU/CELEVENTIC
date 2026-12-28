import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { listOrdersForUser } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await listOrdersForUser(session.user.id);
  return NextResponse.json({ success: true, data });
}
