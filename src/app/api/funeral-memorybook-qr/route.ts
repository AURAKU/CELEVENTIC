import { NextResponse } from "next/server";
import { customerShareOrigin } from "@/lib/app-url";
import { MemoryBookQrError, memoryBookPublicPath, memoryBookQrPng, memoryBookQrSvg } from "@/lib/memorybook-qr";
import { MemoryBookExportError, memoryBookExports } from "@/server/memorybook-export";
import { assertFuneralEventEligible } from "@/server/memorybook-export/eligibility";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Poster QR for a published MemoryBook.
 * The image encodes only `/memorybook/{publicId}` on the public origin.
 * It is not an invitation QR and it does not grant admission.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const publicId = url.searchParams.get("publicId") ?? "";
  const format = url.searchParams.get("format") === "svg" ? "svg" : "png";
  const size = Number(url.searchParams.get("size") ?? "512");
  try {
    const published = memoryBookExports.getPublished(publicId);
    if (!published) {
      return NextResponse.json({ error: "NOT_FOUND", message: "MemoryBook was not found." }, { status: 404 });
    }
    assertFuneralEventEligible(published.book.eventType);
    const origin = customerShareOrigin(null);
    const path = memoryBookPublicPath(published.book.publicId);
    memoryBookExports.noteQrRendered(published.book.publicId);
    if (format === "svg") {
      const svg = await memoryBookQrSvg(origin, published.book.publicId);
      return new NextResponse(svg, {
        status: 200,
        headers: qrHeaders("image/svg+xml; charset=utf-8", path),
      });
    }
    const png = await memoryBookQrPng(origin, published.book.publicId, size);
    return new NextResponse(new Uint8Array(png), {
      status: 200,
      headers: qrHeaders("image/png", path),
    });
  } catch (error) {
    if (error instanceof MemoryBookQrError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: 400 });
    }
    if (error instanceof MemoryBookExportError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
    }
    console.error("memorybook-qr");
    return NextResponse.json({ error: "QR_FAILED", message: "MemoryBook QR failed." }, { status: 500 });
  }
}

function qrHeaders(contentType: string, path: string): HeadersInit {
  return {
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=300",
    "X-Celeventic-Qr-Kind": "memorybook",
    "X-MemoryBook-Public-Path": path,
  };
}
