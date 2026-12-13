import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ticketService } from "@/services/tickets/ticket.service";

export const dynamic = "force-dynamic";

/** The signed-in buyer cancels their own unpaid reservation. Paid orders are refused. */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ orderId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { orderId } = await ctx.params;
  try {
    const order = await ticketService.cancelOwnPendingOrder(orderId, session.user.id);
    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        status: order.status,
        paymentTaken: false,
        refundIssued: false,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cancel failed";
    const status = message === "Order not found" ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
