import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { marketplaceReviewService } from "@/services/marketplace/marketplace-review.service";

export const dynamic = "force-dynamic";

/** Published reviews for an active vendor. Names only; contact fields stay off this response. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const vendor = await prisma.vendor.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const page = Number(req.nextUrl.searchParams.get("page") || "1");
  const reviews = await marketplaceReviewService.listReviews(vendor.id, Number.isFinite(page) ? page : 1, 10);
  return NextResponse.json({
    success: true,
    data: {
      items: reviews.items.map((item) => ({
        id: item.id,
        rating: item.rating,
        comment: item.comment,
        createdAt: item.createdAt,
        user: { name: item.user.name },
      })),
      total: reviews.total,
      page: reviews.page,
      pages: reviews.pages,
      limit: reviews.limit,
    },
  });
}
