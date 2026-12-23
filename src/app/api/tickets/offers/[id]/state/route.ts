import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { ticketOfferService } from "@/services/tickets/ticket-offer.service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    inventoryState: z.enum(["DRAFT", "ON_SALE", "PAUSED", "SOLD_OUT", "CLOSED"]).optional(),
    maxQuantity: z.number().int().positive().optional(),
  })
  .refine((value) => value.inventoryState != null || value.maxQuantity != null, {
    message: "Provide an inventory state or a capacity",
  });

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      select: { eventId: true, event: { select: { organizerId: true, organizationId: true } } },
    });
    if (!ticket) throw new Error("Offer not found");
    if (ticket.event.organizerId !== session.user.id) {
      const member = ticket.event.organizationId
        ? await prisma.organizationMember.findFirst({
            where: {
              userId: session.user.id,
              organizationId: ticket.event.organizationId,
            },
          })
        : null;
      if (!member) throw new Error("Not authorized");
    }
    const body = bodySchema.parse(await req.json());
    const upgraded = body.maxQuantity != null ? await ticketOfferService.upgradeCapacity(id, body.maxQuantity) : null;
    const row = body.inventoryState
      ? await ticketOfferService.setInventoryState(id, body.inventoryState)
      : upgraded;
    if (!row) throw new Error("Offer not found");
    return NextResponse.json({
      success: true,
      data: {
        id: row.id,
        inventoryState: row.inventoryState,
        status: row.status,
        maxQuantity: row.maxQuantity,
        soldCount: row.soldCount,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 400 }
    );
  }
}
