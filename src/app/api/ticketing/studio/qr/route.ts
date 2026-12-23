import { NextResponse } from "next/server";
import { generateBrandedQrPng } from "@/lib/qr/branded-qr-generator";
import { QR_DEFAULT_SIZE } from "@/lib/qr/qr-constants";
import { rateLimit } from "@/lib/rate-limit";
import { TICKET_QR_PREVIEW_PAYLOAD } from "@/lib/ticketing-studio/model";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Design-preview QR only. Payload is the fixed non-admission sentinel
 * (`celeventic-ticket-design-preview`). Public so catalogue / guest demos
 * can render a real QR without a Studio session. Rate-limited.
 */
export async function GET(req: Request) {
  const limited = await rateLimit(`ticket-design-preview-qr:${clientIp(req)}`, 90, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const png = await generateBrandedQrPng(TICKET_QR_PREVIEW_PAYLOAD, null, QR_DEFAULT_SIZE, "guide");
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=300",
      "X-Celeventic-Ticket-Qr": "design-preview",
    },
  });
}
