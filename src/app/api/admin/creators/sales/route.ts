import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { parsePaginationFromUrl, ADMIN_TABLE_LIMIT } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: ADMIN_TABLE_LIMIT });
  const [items, total] = await Promise.all([
    prisma.templateSale.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        template: { select: { name: true, productType: true } },
        buyer: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        earning: true,
      },
    }),
    prisma.templateSale.count(),
  ]);
  return NextResponse.json({ success: true, data: { items, total, page, limit } });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (body.action !== "refund" || typeof body.paymentId !== "string") {
    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  }
  const { creatorServices } = await import("@/services/creators");
  const result = await creatorServices.commerce.reverseSale(body.paymentId, "REFUND");
  return NextResponse.json({ success: true, data: result });
}
