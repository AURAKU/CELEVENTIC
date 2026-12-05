import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celePocketTaskService } from "@/services/celepocket/task.service";

export const dynamic = "force-dynamic";

function gate() {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      { error: "CelePocket preview is not enabled for this environment" },
      { status: 403 }
    );
  }
  return null;
}

const createSchema = z.object({
  title: z.string().min(1).max(200),
  notes: z.string().max(4000).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  dueAt: z.string().datetime().nullable().optional(),
  remindAt: z.string().datetime().nullable().optional(),
  timezone: z.string().min(2).max(64).optional(),
  recurrenceJson: z.string().max(500).nullable().optional(),
  planningHorizon: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).nullable().optional(),
  parentTaskId: z.string().nullable().optional(),
  idempotencyKey: z.string().max(120).nullable().optional(),
});

export async function GET(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const page = Number(url.searchParams.get("page") || "1");
  const pageSize = Number(url.searchParams.get("pageSize") || "30");
  const status = url.searchParams.get("status") as
    | "OPEN"
    | "IN_PROGRESS"
    | "DONE"
    | "CANCELLED"
    | null;
  const data = await celePocketTaskService.list(
    session.user.id,
    page,
    pageSize,
    status || undefined
  );
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = createSchema.parse(await req.json());
    const row = await celePocketTaskService.create(session.user.id, {
      title: body.title,
      notes: body.notes,
      priority: body.priority,
      dueAt: body.dueAt ? new Date(body.dueAt) : null,
      remindAt: body.remindAt ? new Date(body.remindAt) : null,
      timezone: body.timezone,
      recurrenceJson: body.recurrenceJson,
      planningHorizon: body.planningHorizon,
      parentTaskId: body.parentTaskId,
      idempotencyKey: body.idempotencyKey,
    });
    return NextResponse.json({
      success: true,
      data: { id: row.id, title: row.title, status: row.status },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 400 }
    );
  }
}
