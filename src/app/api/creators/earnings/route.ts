import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { creatorServices } from "@/services/creators";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await creatorServices.commerce.earningsWorkspace(session.user.id);
  return NextResponse.json({ success: true, data });
}
