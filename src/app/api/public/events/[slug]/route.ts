import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  publicAvailability,
  publicSalesAccess,
  readCommercialPolicy,
  salesPagePath,
} from "@/lib/tickets/commercial-campaign";
import { isEffectivelyPublic } from "@/lib/discovery/billboard-visibility";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      tickets: {
        where: { status: "PAID" },
        orderBy: { price: "asc" },
      },
    },
  });

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const listedPublicly = isEffectivelyPublic(event);
  const visibleTickets = event.tickets.filter((ticket) => {
    const policy = readCommercialPolicy(ticket.eligibilityJson);
    return publicSalesAccess({
      eventStatus: event.status,
      isPublic: listedPublicly,
      visibility: policy.visibility,
    }) !== "hidden";
  });
  const pageAccess = visibleTickets.some((ticket) => {
    const policy = readCommercialPolicy(ticket.eligibilityJson);
    return publicSalesAccess({
      eventStatus: event.status,
      isPublic: listedPublicly,
      visibility: policy.visibility,
    }) === "listed";
  })
    ? "listed"
    : visibleTickets.length > 0
      ? "unlisted"
      : publicSalesAccess({ eventStatus: event.status, isPublic: listedPublicly, visibility: null });

  if (pageAccess === "hidden") {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: {
      id: event.id,
      slug: event.slug,
      title: event.title,
      eventType: event.eventType,
      description: event.description,
      startDate: event.startDate,
      endDate: event.endDate,
      venueName: event.venueName,
      city: event.city,
      mapsLink: event.mapsLink,
      coverImageUrl: event.coverImageUrl,
      hostName: event.hostName,
      contactPhone: event.contactPhone,
      pricingType: event.pricingType,
      salesPath: salesPagePath(event.slug),
      listing: pageAccess,
      tickets: visibleTickets.map((ticket) => {
        const policy = readCommercialPolicy(ticket.eligibilityJson);
        const remaining = ticket.maxQuantity == null ? null : Math.max(0, ticket.maxQuantity - ticket.soldCount);
        const availability = publicAvailability({
          remaining,
          manualSoldOut: policy.manualSoldOut,
          inventoryState: ticket.inventoryState,
        });
        return {
          id: ticket.id,
          name: ticket.name,
          type: ticket.type,
          description: ticket.description,
          price: Number(ticket.price),
          currency: ticket.currency,
          remaining: availability.remaining,
          availability: availability.availability,
        };
      }),
    },
  });
}
