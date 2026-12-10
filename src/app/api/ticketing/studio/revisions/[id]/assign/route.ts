import { NextResponse } from "next/server";
import { TicketPublishingError } from "@/lib/ticketing-publishing";
import { publishingFailure, publishingUserId, rejectUnknownKeys } from "@/services/ticketing-publishing/http";
import { assignRevision } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const raw = await req.text();
    if (!raw.trim()) throw new TicketPublishingError("Event and ticket class are required");
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new TicketPublishingError("Request is invalid");
    }
    const record = rejectUnknownKeys(body, ["eventId", "ticketId"]);
    if (typeof record.eventId !== "string" || typeof record.ticketId !== "string") {
      throw new TicketPublishingError("Event and ticket class are required");
    }
    const { id } = await context.params;
    const data = await assignRevision(userId, id, record.eventId, record.ticketId);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
