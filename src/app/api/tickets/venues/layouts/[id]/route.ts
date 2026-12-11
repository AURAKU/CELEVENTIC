import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const data = await ticketVenueLayoutService.getLayoutMap(id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true, data });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish") }),
  z.object({
    action: z.literal("addSection"),
    code: z.string().min(1).max(20),
    name: z.string().min(1).max(80),
    zoneKind: z.string().max(40).optional(),
    priceZone: z.string().max(40).optional(),
    rows: z
      .array(
        z.object({
          label: z.string().min(1).max(20),
          seatCount: z.number().int().min(1).max(80),
          accessibleEvery: z.number().int().positive().optional(),
        })
      )
      .max(40)
      .optional(),
  }),
  z.object({
    action: z.literal("holdSeats"),
    seatIds: z.array(z.string()).min(1).max(12),
    eventId: z.string().optional(),
  }),
  z.object({
    action: z.literal("releaseHolds"),
    seatIds: z.array(z.string()).max(12).optional(),
    holdIds: z.array(z.string()).max(12).optional(),
  }),
]);

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const body = patchSchema.parse(await req.json());
    if (body.action === "publish") {
      const data = await ticketVenueLayoutService.publishLayout(session.user.id, id);
      return NextResponse.json({
        success: true,
        data: { id: data.id, status: data.status, version: data.version },
      });
    }
    if (body.action === "addSection") {
      const section = await ticketVenueLayoutService.addSection(session.user.id, id, body);
      return NextResponse.json({ success: true, data: { sectionId: section.id } });
    }
    if (body.action === "releaseHolds") {
      const released = await ticketVenueLayoutService.releaseHolds({
        layoutId: id,
        actorId: session.user.id,
        seatIds: body.seatIds,
        holdIds: body.holdIds,
      });
      return NextResponse.json({ success: true, data: released });
    }
    const hold = await ticketVenueLayoutService.holdSeats({
      layoutId: id,
      userId: session.user.id,
      seatIds: body.seatIds,
      eventId: body.eventId,
    });
    return NextResponse.json({ success: true, data: hold });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 400 }
    );
  }
}
