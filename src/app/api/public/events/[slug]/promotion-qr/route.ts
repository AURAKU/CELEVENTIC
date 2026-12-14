import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { customerShareOrigin } from "@/lib/app-url";
import {
  promotionTarget,
  publicSalesAccess,
  readCommercialPolicy,
} from "@/lib/tickets/commercial-campaign";
import { isEffectivelyPublic } from "@/lib/discovery/billboard-visibility";

export const dynamic = "force-dynamic";

/** PNG of the public sales URL. The image is not an admission credential. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { tickets: { where: { status: "PAID" }, select: { eligibilityJson: true } } },
  });
  if (!event) return new NextResponse(null, { status: 404 });

  const listedPublicly = isEffectivelyPublic(event);
  const visible = event.tickets.some((ticket) => {
    const policy = readCommercialPolicy(ticket.eligibilityJson);
    return publicSalesAccess({
      eventStatus: event.status,
      isPublic: listedPublicly,
      visibility: policy.visibility,
    }) !== "hidden";
  });
  const legacy = publicSalesAccess({
    eventStatus: event.status,
    isPublic: listedPublicly,
    visibility: null,
  });
  if (!visible && legacy === "hidden") return new NextResponse(null, { status: 404 });

  const target = promotionTarget(customerShareOrigin(null), event.slug);
  const png = await QRCode.toBuffer(target, { type: "png", margin: 1, width: 280, errorCorrectionLevel: "M" });
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=300",
      "X-Celeventic-Qr-Kind": "sales-page",
    },
  });
}
