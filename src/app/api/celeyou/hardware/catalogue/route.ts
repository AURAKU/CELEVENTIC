import { NextRequest, NextResponse } from "next/server";
import { hardwareSavedOwnerKey } from "@/lib/celeyou-hardware/saved-owner";
import { listPublicCatalogue, listSavedAndRecent } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const data = await listPublicCatalogue({
    q: url.searchParams.get("q"),
    category: url.searchParams.get("category"),
    availability: url.searchParams.get("availability"),
  });
  const lists = await listSavedAndRecent(await hardwareSavedOwnerKey());
  return NextResponse.json({
    success: true,
    data: { ...data, saved: lists.saved, recent: lists.recent, savedProducts: lists.products },
  });
}
