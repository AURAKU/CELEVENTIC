import { prisma } from "@/lib/prisma";

const HOLD_TTL_MS = 10 * 60 * 1000;

/** TIX-2 venue inventory — independent of guest SeatingPlan (wedding/tables). */
export class TicketVenueLayoutService {
  async createLayout(
    ownerUserId: string,
    input: {
      name: string;
      venueKind?: string;
      venueId?: string;
    }
  ) {
    return prisma.ticketVenueLayout.create({
      data: {
        ownerUserId,
        name: input.name.trim(),
        venueKind: input.venueKind ?? "MIXED",
        venueId: input.venueId ?? null,
        status: "DRAFT",
        version: 1,
      },
    });
  }

  async addSection(
    ownerUserId: string,
    layoutId: string,
    input: {
      code: string;
      name: string;
      zoneKind?: string;
      priceZone?: string;
      rows?: Array<{ label: string; seatCount: number; accessibleEvery?: number }>;
    }
  ) {
    const layout = await prisma.ticketVenueLayout.findFirst({
      where: { id: layoutId, ownerUserId },
    });
    if (!layout) throw new Error("Layout not found");
    if (layout.status === "ARCHIVED") throw new Error("Layout archived");

    return prisma.$transaction(async (tx) => {
      const section = await tx.ticketVenueSection.create({
        data: {
          layoutId,
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          zoneKind: input.zoneKind ?? "SEATED",
          priceZone: input.priceZone ?? null,
        },
      });

      for (const [ri, rowDef] of (input.rows ?? []).entries()) {
        const row = await tx.ticketVenueRow.create({
          data: {
            sectionId: section.id,
            label: rowDef.label,
            sortOrder: ri,
          },
        });
        const seats = Array.from({ length: Math.min(80, Math.max(1, rowDef.seatCount)) }, (_, i) => {
          const n = i + 1;
          const accessible =
            rowDef.accessibleEvery != null && rowDef.accessibleEvery > 0
              ? n % rowDef.accessibleEvery === 0
              : false;
          return {
            sectionId: section.id,
            rowId: row.id,
            label: String(n),
            status: "AVAILABLE" as const,
            accessible,
            priceZone: input.priceZone ?? null,
            sortOrder: i,
          };
        });
        if (seats.length) await tx.ticketVenueSeat.createMany({ data: seats });
      }

      return section;
    });
  }

  async publishLayout(ownerUserId: string, layoutId: string) {
    const layout = await prisma.ticketVenueLayout.findFirst({
      where: { id: layoutId, ownerUserId },
      include: { sections: { include: { seats: { take: 1 } } } },
    });
    if (!layout) throw new Error("Layout not found");
    if (!layout.sections.length) throw new Error("Add sections before publishing");
    return prisma.ticketVenueLayout.update({
      where: { id: layoutId },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
        version: { increment: 1 },
      },
    });
  }

  async getLayoutMap(layoutId: string) {
    const layout = await prisma.ticketVenueLayout.findUnique({
      where: { id: layoutId },
      include: {
        sections: {
          orderBy: { sortOrder: "asc" },
          include: {
            rows: { orderBy: { sortOrder: "asc" } },
            seats: {
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                label: true,
                status: true,
                accessible: true,
                priceZone: true,
                rowId: true,
              },
            },
          },
        },
      },
    });
    if (!layout) return null;
    // Efficient payload — seats as compact records (not heavy DOM concerns)
    return {
      id: layout.id,
      name: layout.name,
      venueKind: layout.venueKind,
      status: layout.status,
      version: layout.version,
      sections: layout.sections.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        zoneKind: s.zoneKind,
        priceZone: s.priceZone,
        rows: s.rows.map((r) => ({ id: r.id, label: r.label })),
        seats: s.seats,
      })),
    };
  }

  async holdSeats(input: {
    layoutId: string;
    userId: string;
    seatIds: string[];
    eventId?: string;
  }) {
    const unique = Array.from(new Set(input.seatIds)).slice(0, 12);
    if (!unique.length) throw new Error("Select at least one seat");

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      // Expire stale holds
      await tx.ticketSeatHold.updateMany({
        where: { status: "HELD", expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
      await tx.ticketVenueSeat.updateMany({
        where: {
          id: { in: unique },
          status: "HELD",
          holds: { every: { status: { not: "HELD" } } },
        },
        data: { status: "AVAILABLE" },
      });

      const seats = await tx.ticketVenueSeat.findMany({
        where: { id: { in: unique }, section: { layoutId: input.layoutId } },
      });
      if (seats.length !== unique.length) throw new Error("Invalid seats for layout");

      for (const seat of seats) {
        if (seat.status === "SOLD" || seat.status === "BLOCKED") {
          throw new Error(`Seat ${seat.label} unavailable`);
        }
        const active = await tx.ticketSeatHold.findFirst({
          where: { seatId: seat.id, status: "HELD", expiresAt: { gt: now } },
        });
        if (active && active.userId !== input.userId) {
          throw new Error(`Seat ${seat.label} already held`);
        }
      }

      const expiresAt = new Date(Date.now() + HOLD_TTL_MS);
      const holds = [];
      for (const seat of seats) {
        await tx.ticketVenueSeat.update({
          where: { id: seat.id },
          data: { status: "HELD" },
        });
        const hold = await tx.ticketSeatHold.create({
          data: {
            layoutId: input.layoutId,
            seatId: seat.id,
            userId: input.userId,
            eventId: input.eventId ?? null,
            status: "HELD",
            expiresAt,
          },
        });
        holds.push(hold);
      }
      return { holds, expiresAt: expiresAt.toISOString(), ttlSeconds: HOLD_TTL_MS / 1000 };
    });
  }

  /**
   * Explicit release of active venue holds. The layout owner may release any
   * hold. A guest may release only their own. Sold seats stay sold, and no
   * payment or refund is recorded.
   */
  async releaseHolds(input: {
    layoutId: string;
    actorId: string;
    seatIds?: string[];
    holdIds?: string[];
  }) {
    const seatIds = Array.from(new Set(input.seatIds ?? [])).slice(0, 12);
    const holdIds = Array.from(new Set(input.holdIds ?? [])).slice(0, 12);
    if (!seatIds.length && !holdIds.length) {
      throw new Error("Choose seats or holds to release");
    }

    return prisma.$transaction(async (tx) => {
      const layout = await tx.ticketVenueLayout.findUnique({
        where: { id: input.layoutId },
        select: { id: true, ownerUserId: true },
      });
      if (!layout) throw new Error("Layout not found");

      const now = new Date();
      const active = await tx.ticketSeatHold.findMany({
        where: {
          layoutId: input.layoutId,
          status: "HELD",
          expiresAt: { gt: now },
        },
      });
      const wanted = active.filter(
        (hold) => seatIds.includes(hold.seatId) || holdIds.includes(hold.id)
      );
      if (!wanted.length) throw new Error("No active holds to release");

      const isOwner = layout.ownerUserId === input.actorId;
      if (!isOwner && wanted.some((hold) => hold.userId !== input.actorId)) {
        throw new Error("Not allowed to release these holds");
      }

      await tx.ticketSeatHold.updateMany({
        where: { id: { in: wanted.map((hold) => hold.id) } },
        data: { status: "RELEASED" },
      });

      const freedSeatIds: string[] = [];
      const affectedSeatIds = Array.from(new Set(wanted.map((hold) => hold.seatId)));
      const seats = await tx.ticketVenueSeat.findMany({
        where: { id: { in: affectedSeatIds } },
        select: { id: true, status: true },
      });
      for (const seat of seats) {
        if (seat.status !== "HELD") continue;
        const stillHeld = await tx.ticketSeatHold.findFirst({
          where: { seatId: seat.id, status: "HELD", expiresAt: { gt: now } },
          select: { id: true },
        });
        if (stillHeld) continue;
        await tx.ticketVenueSeat.update({
          where: { id: seat.id },
          data: { status: "AVAILABLE" },
        });
        freedSeatIds.push(seat.id);
      }

      return { released: wanted.length, freedSeatIds };
    });
  }

  async listMine(ownerUserId: string) {
    return prisma.ticketVenueLayout.findMany({
      where: { ownerUserId },
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: { _count: { select: { sections: true } } },
    });
  }
}

export const ticketVenueLayoutService = new TicketVenueLayoutService();
