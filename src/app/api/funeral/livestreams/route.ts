import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { funeralService } from "@/services/funeral/funeral.service";
import { verifyEventAccess } from "@/lib/event-access";

const createSchema = z.object({
  eventId: z.string(),
  title: z.string().min(1),
  provider: z.enum(["YOUTUBE", "VIMEO", "FACEBOOK", "RTMP", "OTHER"]),
  streamUrl: z.string().url(),
  scheduledAt: z.string().optional(),
  isLive: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const eventId = url.searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId required" }, { status: 400 });
  const rawPage = url.searchParams.get("page");
  const data = await funeralService.getLivestreams(
    eventId,
    rawPage == null || rawPage === "" ? 1 : Number(rawPage)
  );
  return NextResponse.json({
    success: true,
    data: {
      page: data.page,
      pages: data.pages,
      total: data.total,
      limit: data.limit,
      items: data.items,
    },
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = createSchema.parse(await req.json());
    await verifyEventAccess(body.eventId, session.user.id, session.user.role);
    const stream = await funeralService.addLivestream(body.eventId, body);
    return NextResponse.json({ success: true, data: stream }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to add livestream" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const stream = await funeralService.deleteLivestream(id);
  return NextResponse.json({ success: true, data: stream });
}
