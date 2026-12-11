import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadOrderCredentials, retrievalKeyMatches } from "@/services/tickets/ticket-issuance";

export const dynamic = "force-dynamic";

/**
 * Returns credentials already issued to this order.
 * A missing issuance record stays empty. This route does not mint.
 */
export async function GET(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const order = await prisma.ticketOrder.findUnique({
    where: { id: orderId },
    select: { id: true, eventId: true, userId: true, status: true, quantity: true },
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
  return NextResponse.json({
    success: true,
    data: {
      orderId: order.id,
      status: order.status,
      quantity: order.quantity,
      pendingIssuance: credentials.length === 0,
      credentials: credentials.map((credential) => ({
        serial: credential.serial,
        dataUrl: credential.dataUrl,
      })),
    },
  });
}
