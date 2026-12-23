import { NextResponse } from "next/server";
import { publishingFailure, publishingUserId } from "@/services/ticketing-publishing/http";
import { getRevision } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const data = await getRevision(userId, id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
