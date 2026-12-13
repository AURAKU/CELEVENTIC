import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateBrandedQrPng } from "@/lib/qr/branded-qr-generator";
import { QR_DEFAULT_SIZE } from "@/lib/qr/qr-constants";
import { TICKET_QR_PREVIEW_PAYLOAD } from "@/lib/ticketing-studio/model";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Design-preview QR only. The payload is fixed and is not an admission credential. */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const png = await generateBrandedQrPng(TICKET_QR_PREVIEW_PAYLOAD, null, QR_DEFAULT_SIZE, "guide");
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
    },
  });
}
