import { NextResponse } from "next/server";
import { TicketPublishingError } from "@/lib/ticketing-publishing";
import { publishingFailure, publishingUserId } from "@/services/ticketing-publishing/http";
import { issueHolderTicket } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const raw = await req.text();
    let body: unknown = {};
    if (raw.trim()) {
      try {
        body = JSON.parse(raw);
      } catch {
        throw new TicketPublishingError("Request is invalid");
      }
    }
    const { id } = await context.params;
    const data = await issueHolderTicket(userId, id, body);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
