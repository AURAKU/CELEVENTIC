import { NextResponse } from "next/server";
import { memoryBookExports } from "@/server/memorybook-export";
import {
  downloadTokenFrom,
  exportErrorResponse,
  organizerAuthorized,
  presentedFromHeaders,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    let organizerId: string | null | undefined;
    try {
      const snapshot = memoryBookExports.getJobSnapshot(jobId);
      organizerId = memoryBookExports.getPublished(snapshot.publicId)?.book.organizerId;
    } catch {
      return NextResponse.json({ error: "NOT_FOUND", message: "Export job was not found." }, { status: 404 });
    }
    const file = memoryBookExports.download({
      jobId,
      token: downloadTokenFrom(req),
      actor: {
        presented: presentedFromHeaders(req),
        organizerAuthorized: await organizerAuthorized(organizerId),
      },
    });
    return new NextResponse(new Uint8Array(file.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
        "X-MemoryBook-Revision-Id": file.revisionId,
        "X-MemoryBook-Profile": file.profile,
      },
    });
  } catch (error) {
    return exportErrorResponse(error);
  }
}
