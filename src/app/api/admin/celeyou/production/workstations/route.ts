import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  createWorkstationAndMintPairingCode,
  listWorkstations,
} from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

const createWorkstationSchema = z.object({
  code: z.string().min(3).max(32),
  name: z.string().min(2).max(120),
});

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listWorkstations({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      status: url.searchParams.get("status"),
      search: url.searchParams.get("search"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_WORKSTATION_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = createWorkstationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workstation input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const correlationId = randomUUID();
    const data = await createWorkstationAndMintPairingCode({
      ...parsed.data,
      actorUserId: session.user.id,
      correlationId,
    });
    return NextResponse.json({ success: true, data, correlationId }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
