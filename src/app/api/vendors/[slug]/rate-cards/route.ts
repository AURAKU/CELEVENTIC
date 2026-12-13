import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { vendorProfileService } from "@/services/vendor-os/vendor-profile.service";

export const dynamic = "force-dynamic";

/** One page of active prices a vendor already published. Does not invent rates. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const vendor = await prisma.vendor.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const page = await vendorProfileService.listActiveRateCards(vendor.id, req.nextUrl.searchParams.get("page"));
  return NextResponse.json({
    success: true,
    data: {
      items: page.items.map((item) => ({
        id: item.id,
        serviceName: item.serviceName,
        priceMin: Number(item.priceMin),
        priceMax: item.priceMax == null ? null : Number(item.priceMax),
        currency: item.currency,
        description: item.description,
      })),
      total: page.total,
      page: page.page,
      pages: page.pages,
      limit: page.limit,
    },
  });
}
