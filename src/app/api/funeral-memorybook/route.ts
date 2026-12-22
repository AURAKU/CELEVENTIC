import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { verifyEventAccess } from "@/lib/event-access";
import { memoryBookService } from "@/server/memorybook";
import { eventMemoryBookList } from "./event-list";
import { memoryBookErrorResponse } from "./respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const createSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().min(1),
  format: z.enum(["PORTRAIT", "LANDSCAPE"]).optional(),
  widthMm: z.number().int().positive().max(2000).optional(),
  heightMm: z.number().int().positive().max(2000).optional(),
  readingExperience: z.string().optional(),
  designTokens: z.unknown().optional(),
  accessPolicy: z.unknown().optional(),
  entitlements: z.unknown().optional(),
});

export async function GET(req: Request) {
  const session = await getSession();
  return eventMemoryBookList(req, session);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    await verifyEventAccess(body.eventId, session.user.id, session.user.role);
    const data = await memoryBookService.create({
      ...body,
      actorId: session.user.id,
      actorRole: session.user.role,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
