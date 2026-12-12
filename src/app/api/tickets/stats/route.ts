import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ticketService } from "@/services/tickets/ticket.service";
import { verifyEventAccess } from "@/lib/event-access";
import { parsePaginationFromUrl } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const eventId = new URL(req.url).searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId required" }, { status: 400 });

  try {
    await verifyEventAccess(eventId, session.user.id, session.user.role);
    const { page, limit } = parsePaginationFromUrl(req.url);
    const datePage = Number(new URL(req.url).searchParams.get("datePage") ?? 1);
    const channelPage = Number(new URL(req.url).searchParams.get("channelPage") ?? 1);
    const stats = await ticketService.getEventStats(eventId, page, limit, datePage, channelPage);
    return NextResponse.json({ success: true, data: stats });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Access denied" },
      { status: 403 }
    );
  }
}
