import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { sellerEarningsService } from "@/services/sellers";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await sellerEarningsService.overview(session.user.id);
  return NextResponse.json({ success: true, data });
}
