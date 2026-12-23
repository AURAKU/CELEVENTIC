import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { parsePaginationFromUrl } from "@/lib/pagination";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = ["OPEN", "REVIEWED", "DISMISSED"] as const;

/**
 * CeleMe safety reports for administrators.
 * Returns report metadata and reporter-provided details only.
 * Never joins or returns private message bodies.
 */
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(req.url);
  const { page, limit, skip } = parsePaginationFromUrl(url, { limit: 20, maxLimit: 50 });
  const statusRaw = url.searchParams.get("status");
  const status = STATUSES.includes(statusRaw as (typeof STATUSES)[number])
    ? (statusRaw as (typeof STATUSES)[number])
    : undefined;
  const where = status ? { status } : {};

  const [total, rows] = await Promise.all([
    prisma.celeMeSafetyReport.count({ where }),
    prisma.celeMeSafetyReport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        reporterUserId: true,
        targetUserId: true,
        threadId: true,
        messageId: true,
        category: true,
        details: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    success: true,
    data: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
      items: rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        messageBody: null,
      })),
      unrestrictedPrivateMessages: false,
    },
  });
}

const patchSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(STATUSES),
});

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a report and a status." }, { status: 400 });
  }

  const existing = await prisma.celeMeSafetyReport.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, status: true },
  });
  if (!existing) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  const updated = await prisma.celeMeSafetyReport.update({
    where: { id: existing.id },
    data: { status: parsed.data.status },
    select: { id: true, status: true, updatedAt: true },
  });

  await createAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "celeme_safety_report",
    entityId: updated.id,
    details: { from: existing.status, to: updated.status },
  });

  return NextResponse.json({
    success: true,
    data: { id: updated.id, status: updated.status, updatedAt: updated.updatedAt.toISOString() },
  });
}
