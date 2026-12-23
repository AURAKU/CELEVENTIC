import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const threadId = url.searchParams.get("thread")?.trim();
  const q = url.searchParams.get("q")?.trim() ?? "";
  if (!threadId) return NextResponse.json({ error: "thread required" }, { status: 400 });
  try {
    const items = await messageService.searchThreadMessages(session.user.id, threadId, q, 30);
    return NextResponse.json({ success: true, data: { items } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Search failed" }, { status: 400 });
  }
}
