import { NextResponse } from "next/server";
import { memoryBookExports } from "@/server/memorybook-export";
import { persistReadyExport } from "@/server/memorybook/stored-export";
import {
  exportErrorResponse,
  organizerAuthorized,
  presentedFrom,
  readJsonObject,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const body = await readJsonObject(req);
    let organizerId: string | null | undefined;
    try {
      const snapshot = memoryBookExports.getJobSnapshot(jobId);
      organizerId = memoryBookExports.getPublished(snapshot.publicId)?.book.organizerId;
    } catch {
      return NextResponse.json({ error: "NOT_FOUND", message: "Export job was not found." }, { status: 404 });
    }
    const result = await memoryBookExports.retry(jobId, {
      presented: presentedFrom(body),
      organizerAuthorized: await organizerAuthorized(organizerId),
    });
    if (result.status === "READY") await persistReadyExport(result.id);
    return NextResponse.json(result, { status: result.status === "READY" ? 200 : 422 });
  } catch (error) {
    return exportErrorResponse(error);
  }
}
