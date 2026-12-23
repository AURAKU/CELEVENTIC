import { NextResponse } from "next/server";
import { publishingFailure, publishingUserId } from "@/services/ticketing-publishing/http";
import { listOwnedPublishingCatalog } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const events = await listOwnedPublishingCatalog(userId);
    return NextResponse.json({ success: true, data: { events } });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
