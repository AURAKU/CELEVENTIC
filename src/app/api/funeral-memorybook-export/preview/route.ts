import { NextResponse } from "next/server";
import { memoryBookExports } from "@/server/memorybook-export";
import {
  exportErrorResponse,
  organizerAuthorized,
  presentedFrom,
  profileFrom,
  publishedExportMirror,
  readJsonObject,
} from "@/server/memorybook-export/route-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const publicId = typeof body.publicId === "string" ? body.publicId : "";
    const published = await publishedExportMirror(publicId);
    if (!published) {
      return NextResponse.json({ error: "NOT_FOUND", message: "MemoryBook was not found." }, { status: 404 });
    }
    const preview = await memoryBookExports.preview(publicId, profileFrom(body.profile ?? "DIGITAL"), {
      presented: presentedFrom(body),
      organizerAuthorized: await organizerAuthorized(published.book.organizerId),
    });
    return NextResponse.json({ preview });
  } catch (error) {
    return exportErrorResponse(error);
  }
}
