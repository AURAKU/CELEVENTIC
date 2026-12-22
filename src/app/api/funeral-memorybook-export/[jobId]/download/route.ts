import { NextResponse } from "next/server";
import { MemoryBookExportError, memoryBookExports } from "@/server/memorybook-export";
import { readStoredExport } from "@/server/memorybook/stored-export";
import {
  downloadTokenFrom,
  exportErrorResponse,
  organizerAuthorized,
  presentedFromHeaders,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function pdfResponse(file: { bytes: Uint8Array; filename: string; revisionId: string; profile: string }) {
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
}

export async function GET(req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    let organizerId: string | null | undefined;
    try {
      const snapshot = memoryBookExports.getJobSnapshot(jobId);
      organizerId = memoryBookExports.getPublished(snapshot.publicId)?.book.organizerId;
    } catch (error) {
      if (error instanceof MemoryBookExportError && error.code === "NOT_FOUND") {
        const stored = await readStoredExport({
          jobId,
          token: downloadTokenFrom(req),
          presented: presentedFromHeaders(req),
        });
        if (!stored) {
          return NextResponse.json({ error: "NOT_FOUND", message: "Export job was not found." }, { status: 404 });
        }
        return pdfResponse(stored);
      }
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
    return pdfResponse(file);
  } catch (error) {
    return exportErrorResponse(error);
  }
}
