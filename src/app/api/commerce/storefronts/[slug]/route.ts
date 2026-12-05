import { NextResponse } from "next/server";
import { commerceMerchantService } from "@/services/commerce/merchant.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  const { slug } = await ctx.params;
  const data = await commerceMerchantService.getPublicStorefront(slug);
  if (!data) return NextResponse.json({ error: "Store not found" }, { status: 404 });
  return NextResponse.json({ success: true, data });
}
