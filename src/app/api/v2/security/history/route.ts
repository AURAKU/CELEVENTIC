import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clampPage } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const page = clampPage(Number(url.searchParams.get("page") || "1"));
  const limit = 20;
  const where = { userId: session.user.id };
  const [total, items] = await Promise.all([
    prisma.securityAuditEvent.count({ where }),
    prisma.securityAuditEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, kind: true, detail: true, createdAt: true },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / limit));
  return NextResponse.json({
    success: true,
    data: {
      items: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
      page,
      pages,
      total,
      hasMore: page < pages,
    },
  });
}
