import { NextResponse } from "next/server";
import { memoryBookExports } from "@/server/memorybook-export";
import { persistReadyExport } from "@/server/memorybook/stored-export";
import {
  exportErrorResponse,
  organizerAuthorized,
  orientationFrom,
  presentedFrom,
  presentedFromHeaders,
  profileFrom,
  publishedExportMirror,
  readJsonObject,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const publicId = new URL(req.url).searchParams.get("publicId") ?? "";
    const published = await publishedExportMirror(publicId);
    if (!published) {
      return NextResponse.json({ error: "NOT_FOUND", message: "MemoryBook was not found." }, { status: 404 });
    }
    const listed = memoryBookExports.list(publicId, {
      presented: presentedFromHeaders(req),
      organizerAuthorized: await organizerAuthorized(published.book.organizerId),
    });
    return NextResponse.json(listed);
  } catch (error) {
    return exportErrorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const publicId = typeof body.publicId === "string" ? body.publicId : "";
    const published = await publishedExportMirror(publicId);
    if (!published) {
      return NextResponse.json({ error: "NOT_FOUND", message: "MemoryBook was not found." }, { status: 404 });
    }
    const result = await memoryBookExports.queueAndRun({
      publicId,
      profile: profileFrom(body.profile),
      orientation: orientationFrom(body.orientation),
      actor: {
        presented: presentedFrom(body),
        organizerAuthorized: await organizerAuthorized(published.book.organizerId),
      },
    });
    if (result.status === "READY") await persistReadyExport(result.id);
    return NextResponse.json(result, { status: result.status === "READY" ? 201 : 422 });
  } catch (error) {
    return exportErrorResponse(error);
  }
}
