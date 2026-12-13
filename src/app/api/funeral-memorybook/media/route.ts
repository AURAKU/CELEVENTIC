import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { verifyEventAccess } from "@/lib/event-access";
import { MAX_LIMIT, MEMORY_BOOK_MEDIA_LIMIT, parsePaginationFromUrl } from "@/lib/pagination";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../respond";

type MediaListSession = {
  user?: { id?: string | null; role?: UserRole | null };
} | null;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const session = await getSession();
  return memoryBookMediaList(req, session);
}

export async function memoryBookMediaList(req: Request, session: MediaListSession) {
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const publicId = new URL(req.url).searchParams.get("publicId")?.trim() ?? "";
  if (!publicId) {
    return NextResponse.json({ error: "publicId is required", code: "INVALID" }, { status: 400 });
  }
  try {
    const eventId = await memoryBookService.eventIdForBook(publicId);
    await verifyEventAccess(eventId, session.user.id, session.user.role);
    const requested = parsePaginationFromUrl(req.url, { limit: MEMORY_BOOK_MEDIA_LIMIT, maxLimit: MAX_LIMIT });
    const data = await memoryBookService.listMedia(
      publicId,
      { userId: session.user.id, role: session.user.role },
      requested.page,
      requested.limit
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
