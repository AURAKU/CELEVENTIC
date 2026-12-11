import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";
import { parsePaginationFromUrl } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const threadId = url.searchParams.get("thread")?.trim();
  if (!threadId) return NextResponse.json({ error: "thread required" }, { status: 400 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: 24, maxLimit: 48 });
  try {
    const data = await messageService.listThreadMedia(session.user.id, threadId, page, limit);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Media list failed" }, { status: 400 });
  }
}
