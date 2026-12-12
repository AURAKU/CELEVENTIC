import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { loadOrderCredentials, retrievalKeyMatches } from "@/services/tickets/ticket-issuance";

export const dynamic = "force-dynamic";

/**
 * Returns credentials already issued to this order.
 * A missing issuance record stays empty. This route does not mint.
 */
function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function GET(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const ip = clientIp(req);
  const limited = await rateLimit(`ticket-retrieve:${ip}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { orderId } = await params;
  const order = await prisma.ticketOrder.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      eventId: true,
      userId: true,
      status: true,
      quantity: true,
      buyerName: true,
      ticket: { select: { name: true, offerClass: true } },
      event: {
        select: {
          title: true,
          startDate: true,
          venueName: true,
          city: true,
          hostName: true,
          contactPhone: true,
          coverImageUrl: true,
        },
      },
    },
  });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const session = await getServerSession(authOptions);
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const ownsAccount = Boolean(session?.user?.id && order.userId === session.user.id);
  const ownsKey = await retrievalKeyMatches(order.eventId, order.id, key);
  if (!ownsAccount && !ownsKey) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const credentials = await loadOrderCredentials(order.eventId, order.id);
  const venue = [order.event.venueName, order.event.city].filter(Boolean).join(", ");
  return NextResponse.json({
    success: true,
    data: {
      orderId: order.id,
      status: order.status,
      quantity: order.quantity,
      holderName: order.buyerName,
      eventTitle: order.event.title,
      startsAt: order.event.startDate.toISOString(),
      venue,
      ticketClass: order.ticket.offerClass,
      ticketName: order.ticket.name,
      organizerName: order.event.hostName,
      organizerPhone: order.event.contactPhone,
      coverImageUrl: order.event.coverImageUrl,
      pendingIssuance: credentials.length === 0,
      credentials: credentials.map((credential) => ({
        serial: credential.serial,
        dataUrl: credential.dataUrl,
        admitted: Boolean(credential.admitted),
      })),
    },
  });
}
