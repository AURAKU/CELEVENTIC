import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { sellerRolesService } from "@/services/sellers";
import { parsePaginationFromUrl, ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { isSellerAccountRole } from "@/lib/sellers/categories";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: ADMIN_TABLE_LIMIT });
  const url = new URL(req.url);
  const category = url.searchParams.get("category");

  const [creators, vendors, merchants, disputes] = await Promise.all([
    prisma.designerProfile.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { id: true, email: true, name: true, status: true } } },
    }),
    prisma.vendor.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, userId: true, businessName: true, isActive: true, verificationStatus: true },
    }),
    prisma.commerceMerchant.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, userId: true, displayName: true, status: true, merchantKind: true },
    }),
    prisma.marketplaceDispute.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, status: true, reason: true, bookingId: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({
    success: true,
    data: {
      category: category ?? "all",
      creators,
      vendors,
      merchants,
      disputes,
      page,
      limit,
    },
  });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (body.action === "fraud_flag") {
    if (!isSellerAccountRole(body.category) || typeof body.userId !== "string") {
      return NextResponse.json({ error: "Invalid fraud flag request." }, { status: 400 });
    }
    const data = await sellerRolesService.setFraudFlag(
      body.userId,
      body.category,
      Boolean(body.fraudFlag),
      session.user.id
    );
    return NextResponse.json({ success: true, data });
  }
  if (body.action === "settle") {
    return NextResponse.json(
      {
        success: false,
        error:
          "Authorized settlements are gated. Live wallet withdrawals, transfers, and payouts are not enabled.",
      },
      { status: 403 }
    );
  }
  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
