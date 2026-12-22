import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { parsePaginationFromUrl, ISSUED_CREDENTIAL_LIMIT } from "@/lib/pagination";
import { listIssuedCredentialPage, retrievalKeyMatches } from "@/services/tickets/ticket-issuance";
import { loadStampedOrderDesign } from "@/services/tickets/order-design-binding";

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
      ticketId: true,
      ticket: { select: { id: true, name: true, offerClass: true } },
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

  const { page } = parsePaginationFromUrl(req.url, {
    limit: ISSUED_CREDENTIAL_LIMIT,
    maxLimit: ISSUED_CREDENTIAL_LIMIT,
  });
  const listed = await listIssuedCredentialPage(order.eventId, order.id, page);
  const design = await loadStampedOrderDesign(order.eventId, order.id, order.ticketId);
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
      design: design
        ? {
            revisionId: design.revisionId,
            templateKind: design.templateKind,
            format: design.format,
            canvas: design.canvas,
            blocks: design.blocks,
          }
        : null,
      pendingIssuance: listed.total === 0,
      page: listed.page,
      pages: listed.pages,
      total: listed.total,
      limit: listed.limit,
      items: listed.items,
      credentials: listed.items,
    },
  });
}
