import { NextResponse } from "next/server";
import { TicketPublishingError } from "@/lib/ticketing-publishing";
import { publishingFailure, publishingUserId } from "@/services/ticketing-publishing/http";
import { renderIssuedTicketPng } from "@/services/ticketing-publishing/publishing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const userId = await publishingUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const url = new URL(req.url);
    if (url.searchParams.has("token") || url.searchParams.has("credential") || url.searchParams.has("qrCredential")) {
      throw new TicketPublishingError("Issued credential must be issued by the server");
    }
    const { id } = await context.params;
    const png = await renderIssuedTicketPng(userId, id);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const failure = publishingFailure(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
