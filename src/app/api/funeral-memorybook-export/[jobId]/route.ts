import { NextResponse } from "next/server";
import { memoryBookExports } from "@/server/memorybook-export";
import {
  exportErrorResponse,
  organizerAuthorized,
  presentedFromHeaders,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const book = bookForJob(jobId);
    if (!book) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Export job was not found." }, { status: 404 });
    }
    const status = memoryBookExports.getJob(jobId, {
      presented: presentedFromHeaders(req),
      organizerAuthorized: await organizerAuthorized(book.organizerId),
    });
    return NextResponse.json(status);
  } catch (error) {
    return exportErrorResponse(error);
  }
}

function bookForJob(jobId: string): { organizerId?: string | null } | null {
  try {
    const snapshot = memoryBookExports.getJobSnapshot(jobId);
    return memoryBookExports.getPublished(snapshot.publicId)?.book ?? null;
  } catch {
    return null;
  }
}
