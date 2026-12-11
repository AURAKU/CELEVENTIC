import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") ?? 12) || 12));
  const people = await messageService.discoverPeople(session.user.id, q, limit);
  return NextResponse.json({ success: true, data: { items: people } });
}
