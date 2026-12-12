import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { verifyEventAccess } from "@/lib/event-access";
import { MAX_LIMIT, MEMORY_BOOK_REVISION_LIMIT, parsePaginationFromUrl } from "@/lib/pagination";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../respond";

type RevisionSession = {
  user?: { id?: string | null; role?: UserRole | null };
} | null;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const session = await getSession();
  return memoryBookRevisionList(req, session);
}

export async function memoryBookRevisionList(req: Request, session: RevisionSession) {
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
    const requested = parsePaginationFromUrl(req.url, { limit: MEMORY_BOOK_REVISION_LIMIT, maxLimit: MAX_LIMIT });
    const data = await memoryBookService.listRevisions(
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

export async function POST(req: Request) {
  const session = await getSession();
  return memoryBookRevisionRestore(req, session);
}

export async function memoryBookRevisionRestore(req: Request, session: RevisionSession) {
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID" }, { status: 400 });
  }
  const record = body && typeof body === "object" && !Array.isArray(body) ? (body as { publicId?: unknown; revisionId?: unknown }) : {};
  const publicId = typeof record.publicId === "string" ? record.publicId.trim() : "";
  const revisionId = typeof record.revisionId === "string" ? record.revisionId.trim() : "";
  if (!publicId || !revisionId) {
    return NextResponse.json({ error: "publicId and revisionId are required", code: "INVALID" }, { status: 400 });
  }
  try {
    const eventId = await memoryBookService.eventIdForBook(publicId);
    await verifyEventAccess(eventId, session.user.id, session.user.role);
    const data = await memoryBookService.restoreRevision(publicId, revisionId, {
      userId: session.user.id,
      role: session.user.role,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
