import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  kind: z.enum(["EVENT", "APPOINTMENT", "MEETING"]).optional(),
  notes: z.string().max(4000).optional(),
  location: z.string().max(200).optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  allDay: z.boolean().optional(),
  timezone: z.string().max(64).optional(),
  recurrenceJson: z.string().max(2000).nullable().optional(),
  linkedTaskId: z.string().nullable().optional(),
  privacy: z.enum(["PRIVATE", "STANDARD"]).optional(),
  idempotencyKey: z.string().max(120).optional(),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const view = (url.searchParams.get("view") || "week") as "day" | "week" | "month" | "year";
  const anchor = url.searchParams.get("anchor");
  const data = await celePocketCalendarService.listView(session.user.id, {
    view,
    anchor: anchor ? new Date(anchor) : new Date(),
    timezone: url.searchParams.get("timezone") || undefined,
  });
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    const data = await celePocketCalendarService.createEvent(session.user.id, {
      ...body,
      startsAt: new Date(body.startsAt),
      endsAt: new Date(body.endsAt),
    });
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 400 }
    );
  }
}
