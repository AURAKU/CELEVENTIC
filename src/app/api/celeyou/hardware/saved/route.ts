import { NextResponse } from "next/server";
import { hardwareSavedOwnerKey } from "@/lib/celeyou-hardware/saved-owner";
import { listSavedAndRecent, toggleSaved } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await listSavedAndRecent(await hardwareSavedOwnerKey());
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { productId?: string } | null;
  if (!body?.productId) {
    return NextResponse.json({ error: "Product is required." }, { status: 400 });
  }
  try {
    const key = await hardwareSavedOwnerKey();
    await toggleSaved(key, body.productId);
    const data = await listSavedAndRecent(key);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Saved items could not be updated." },
      { status: 400 }
    );
  }
}
