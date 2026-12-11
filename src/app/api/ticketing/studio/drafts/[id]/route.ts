import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { readTicketDesignDocument } from "@/lib/ticketing-studio/model";
import { DraftAccessError, getTicketDraft, updateTicketDraft } from "@/services/ticketing-studio/draft.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function userId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id: draftId } = await context.params;
    const data = await getTicketDraft(id, draftId);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const status = error instanceof DraftAccessError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id: draftId } = await context.params;
    const raw = await req.text();
    if (!raw.trim()) return NextResponse.json({ error: "Ticket design is missing" }, { status: 400 });
    let body: { document?: unknown };
    try {
      body = JSON.parse(raw) as { document?: unknown };
    } catch {
      return NextResponse.json({ error: "Ticket design is invalid" }, { status: 400 });
    }
    const document = readTicketDesignDocument(body.document ?? body);
    const data = await updateTicketDraft(id, draftId, document);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const status = error instanceof DraftAccessError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status });
  }
}
