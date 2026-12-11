import { NextResponse } from "next/server";
import { TicketPublishingError } from "@/lib/ticketing-publishing";
import { publishingFailure, publishingUserId, rejectUnknownKeys } from "@/services/ticketing-publishing/http";
import { publishRevision } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const raw = await req.text();
    if (!raw.trim()) throw new TicketPublishingError("Ticket design is missing");
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new TicketPublishingError("Request is invalid");
    }
    const record = rejectUnknownKeys(body, ["draftId"]);
    if (typeof record.draftId !== "string" || !record.draftId.trim()) {
      throw new TicketPublishingError("Saved ticket design is required");
    }
    const data = await publishRevision(userId, record.draftId.trim());
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
