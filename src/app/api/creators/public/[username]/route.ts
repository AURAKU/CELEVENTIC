import { NextResponse } from "next/server";
import { creatorServices } from "@/services/creators";

export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const data = await creatorServices.profiles.publicStorefront(username);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true, data });
}
