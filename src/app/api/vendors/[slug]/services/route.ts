import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { vendorProfileService } from "@/services/vendor-os/vendor-profile.service";

export const dynamic = "force-dynamic";

/** One page of active services a vendor already published. Prices are the stored amounts. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const vendor = await prisma.vendor.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const page = await vendorProfileService.listActiveServices(vendor.id, req.nextUrl.searchParams.get("page"));
  return NextResponse.json({
    success: true,
    data: {
      items: page.items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        priceFrom: Number(item.priceFrom),
        priceTo: item.priceTo == null ? null : Number(item.priceTo),
        currency: item.currency,
      })),
      total: page.total,
      page: page.page,
      pages: page.pages,
      limit: page.limit,
    },
  });
}
