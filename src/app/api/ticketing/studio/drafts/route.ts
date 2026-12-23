import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { readTicketDesignDocument } from "@/lib/ticketing-studio/model";
import { createTicketDraft, listTicketDrafts } from "@/services/ticketing-studio/draft.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function userId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export async function GET(req: Request) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const page = Number(params.get("page") ?? "1");
  const limit = Number(params.get("limit") ?? "12");
  const data = await listTicketDrafts(id, page, limit);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const raw = await req.text();
    if (!raw.trim()) return NextResponse.json({ error: "Ticket design is missing" }, { status: 400 });
    let body: { document?: unknown };
    try {
      body = JSON.parse(raw) as { document?: unknown };
    } catch {
      return NextResponse.json({ error: "Ticket design is invalid" }, { status: 400 });
    }
    const document = readTicketDesignDocument(body.document ?? body);
    const data = await createTicketDraft(id, document);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
