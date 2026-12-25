import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { parsePaginationFromUrl, ADMIN_TABLE_LIMIT } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: ADMIN_TABLE_LIMIT });
  const [items, total] = await Promise.all([
    prisma.creatorCopyrightComplaint.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.creatorCopyrightComplaint.count(),
  ]);
  return NextResponse.json({ success: true, data: { items, total, page, limit } });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const summary = String(body.summary ?? "").trim();
  if (summary.length < 8) {
    return NextResponse.json({ error: "Add a short description of the rights issue." }, { status: 400 });
  }
  const row = await prisma.creatorCopyrightComplaint.create({
    data: {
      reporterId: session.user.id,
      templateId: typeof body.templateId === "string" ? body.templateId : null,
      creatorId: typeof body.creatorId === "string" ? body.creatorId : null,
      summary: summary.slice(0, 2000),
      status: "OPEN",
    },
  });
  await createAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "CreatorCopyrightComplaint",
    entityId: row.id,
  });
  return NextResponse.json({ success: true, data: { id: row.id } }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");
  if (!id || !["OPEN", "REVIEWING", "UPHELD", "DISMISSED"].includes(status)) {
    return NextResponse.json({ error: "Invalid complaint update." }, { status: 400 });
  }
  const row = await prisma.creatorCopyrightComplaint.update({
    where: { id },
    data: { status },
  });
  return NextResponse.json({ success: true, data: row });
}
