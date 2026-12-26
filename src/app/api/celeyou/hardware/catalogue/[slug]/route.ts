import { NextResponse } from "next/server";
import { getPublicProduct, rememberView } from "@/services/celeyou-hardware/commerce.service";
import { hardwareSavedOwnerKey } from "@/lib/celeyou-hardware/saved-owner";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const data = await getPublicProduct(slug);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await rememberView(await hardwareSavedOwnerKey(), data.product.id);
  return NextResponse.json({ success: true, data });
}
