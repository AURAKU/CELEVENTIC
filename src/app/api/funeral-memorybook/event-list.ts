import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { verifyEventAccess } from "@/lib/event-access";
import { parsePaginationFromUrl } from "@/lib/pagination";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "./respond";

export type StudioListSession = {
  user?: { id?: string | null; role?: UserRole | null };
} | null;

/** Shared studio list handler — kept out of route.ts for Next route type validity. */
export async function eventMemoryBookList(req: Request, session: StudioListSession) {
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const eventId = new URL(req.url).searchParams.get("eventId")?.trim() ?? "";
  if (!eventId) return NextResponse.json({ error: "eventId is required", code: "INVALID" }, { status: 400 });
  try {
    await verifyEventAccess(eventId, session.user.id, session.user.role);
    const requested = parsePaginationFromUrl(req.url, { limit: 20, maxLimit: 100 });
    const data = await memoryBookService.listForEvent(
      eventId,
      { userId: session.user.id, role: session.user.role },
      requested.page,
      requested.limit
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
