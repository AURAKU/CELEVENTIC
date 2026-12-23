import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  TICKET_OFFER_CLASSES,
  ticketOfferService,
} from "@/services/tickets/ticket-offer.service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().min(2).max(120),
  offerClass: z.enum(TICKET_OFFER_CLASSES as unknown as [string, ...string[]]),
  description: z.string().max(2000).optional(),
  price: z.number().min(0),
  maxQuantity: z.number().int().positive().optional(),
  maxPerOrder: z.number().int().positive().optional(),
  currency: z.string().min(3).max(3).optional(),
  salesStartAt: z.string().datetime().nullable().optional(),
  salesEndAt: z.string().datetime().nullable().optional(),
  isComplimentary: z.boolean().optional(),
  eligibility: z.record(z.unknown()).optional(),
});

async function assertEventOrganizer(userId: string, eventId: string) {
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [
        { organizerId: userId },
        { organization: { members: { some: { userId } } } },
      ],
    },
    select: { id: true },
  });
  if (!event) throw new Error("Not authorized for this event");
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId required" }, { status: 400 });
  const data = await ticketOfferService.listEventOffers(eventId);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    await assertEventOrganizer(session.user.id, body.eventId);
    const row = await ticketOfferService.createOffer({
      eventId: body.eventId,
      name: body.name,
      offerClass: body.offerClass as (typeof TICKET_OFFER_CLASSES)[number],
      description: body.description,
      price: body.price,
      maxQuantity: body.maxQuantity,
      maxPerOrder: body.maxPerOrder,
      currency: body.currency,
      salesStartAt: body.salesStartAt ? new Date(body.salesStartAt) : null,
      salesEndAt: body.salesEndAt ? new Date(body.salesEndAt) : null,
      isComplimentary: body.isComplimentary,
      eligibility: body.eligibility,
    });
    return NextResponse.json({
      success: true,
      data: { id: row.id, offerClass: row.offerClass, inventoryState: row.inventoryState },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 400 }
    );
  }
}
