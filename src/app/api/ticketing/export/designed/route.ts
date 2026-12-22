import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  buildDesignedTicketPdf,
  exportFilename,
  type DesignedTicketExportMeta,
} from "@/lib/ticketing-studio/export-designed-ticket";
import type { TicketFormat } from "@/lib/ticketing-studio/model";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PNG_BYTES = 8_000_000;

function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Accepts a PNG capture of the designed ticket face and returns a sized PDF.
 * Demo exports are allowed without auth. Non-demo exports require a session.
 */
export async function POST(req: Request) {
  const limited = await rateLimit(`ticket-export:${clientIp(req)}`, 30, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: {
    pngBase64?: string;
    meta?: Partial<DesignedTicketExportMeta> & { format?: string };
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const pngBase64 = typeof body.pngBase64 === "string" ? body.pngBase64.replace(/^data:image\/png;base64,/, "") : "";
  if (!pngBase64) return NextResponse.json({ error: "pngBase64 required" }, { status: 400 });

  const raw = Buffer.from(pngBase64, "base64");
  if (raw.byteLength < 32 || raw.byteLength > MAX_PNG_BYTES) {
    return NextResponse.json({ error: "PNG size out of range" }, { status: 400 });
  }
  if (raw[0] !== 0x89 || raw[1] !== 0x50) {
    return NextResponse.json({ error: "PNG required" }, { status: 400 });
  }

  const format = (body.meta?.format === "landscape" || body.meta?.format === "compact"
    ? body.meta.format
    : "portrait") as TicketFormat;

  const demo = body.meta?.demo !== false;
  if (!demo) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const meta: DesignedTicketExportMeta = {
    templateId: String(body.meta?.templateId ?? "ticket").slice(0, 80),
    title: String(body.meta?.title ?? "Ticket").slice(0, 120),
    format,
    locale: body.meta?.locale,
    holderName: body.meta?.holderName,
    eventTitle: body.meta?.eventTitle,
    venue: body.meta?.venue,
    eventDate: body.meta?.eventDate,
    ticketClass: body.meta?.ticketClass,
    serial: body.meta?.serial,
    demo,
  };

  const pdf = await buildDesignedTicketPdf(new Uint8Array(raw), meta);
  const filename = exportFilename(meta, "pdf");
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Celeventic-Ticket-Export": demo ? "demo" : "issued",
    },
  });
}
