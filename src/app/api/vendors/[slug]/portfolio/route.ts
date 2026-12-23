import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { vendorMediaService } from "@/services/vendor-os/vendor-media.service";

export const dynamic = "force-dynamic";

/** Public portfolio pages for an active vendor. Does not include private profile fields. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const vendor = await prisma.vendor.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const portfolio = await vendorMediaService.listActiveMedia(vendor.id, {
    page: req.nextUrl.searchParams.get("page"),
  });
  return NextResponse.json({
    success: true,
    data: {
      items: portfolio.items.map((item) => ({
        id: item.id,
        type: item.type,
        url: item.url,
        thumbnailUrl: item.thumbnailUrl,
        caption: item.caption,
      })),
      total: portfolio.total,
      page: portfolio.page,
      pages: portfolio.pages,
      limit: portfolio.limit,
    },
  });
}
