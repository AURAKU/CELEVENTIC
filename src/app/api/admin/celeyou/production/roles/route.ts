import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { PRODUCTION_OPERATIONAL_ROLES } from "@/lib/celeyou-production/permissions";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  assignProductionRole,
  listProductionRoleAssignments,
} from "@/services/celeyou-production/overview.service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const data = await listProductionRoleAssignments();
  return NextResponse.json({ success: true, data });
}

const assignSchema = z.object({
  targetUserId: z.string().min(1),
  operationalRole: z.enum(PRODUCTION_OPERATIONAL_ROLES),
  notes: z.string().max(400).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const parsed = assignSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid input" }, { status: 400 });
  }
  if (
    (parsed.data.operationalRole === "SUPER_ADMIN" ||
      parsed.data.operationalRole === "TECHNICAL_ADMIN") &&
    session.user.role !== "SUPER_ADMIN"
  ) {
    return NextResponse.json(
      { error: "Only Super Admins may assign Technical Admin or Super Admin production roles", code: "PERMISSION_DENIED" },
      { status: 403 }
    );
  }
  try {
    const row = await assignProductionRole({
      targetUserId: parsed.data.targetUserId,
      operationalRole: parsed.data.operationalRole,
      actorUserId: session.user.id,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ success: true, data: row }, { status: 201 });
  } catch (error) {
    const { status, body } = toProductionErrorPayload(error);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const target = await prisma.productionRoleAssignment.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  if (
    (target.operationalRole === "SUPER_ADMIN" || target.operationalRole === "TECHNICAL_ADMIN") &&
    session.user.role !== "SUPER_ADMIN"
  ) {
    return NextResponse.json({ error: "Forbidden", code: "PERMISSION_DENIED" }, { status: 403 });
  }
  await prisma.productionRoleAssignment.update({ where: { id }, data: { isActive: false } });
  return NextResponse.json({ success: true });
}
