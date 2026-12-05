import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { globalSearch } from "@/services/workspace/global-search.service";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`global-search:${session.user.id}`, 60, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many search requests. Please wait a moment." }, { status: 429 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 120);
  const types = url.searchParams.get("types")?.split(",").filter(Boolean);

  const results = await globalSearch(session.user.id, q, types);
  return NextResponse.json({ success: true, data: results });
}
