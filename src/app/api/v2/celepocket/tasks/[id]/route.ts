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

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  notes: z.string().max(4000).nullable().optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
  dueAt: z.string().datetime().nullable().optional(),
  remindAt: z.string().datetime().nullable().optional(),
  timezone: z.string().min(2).max(64).optional(),
  recurrenceJson: z.string().max(500).nullable().optional(),
  planningHorizon: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).nullable().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const body = patchSchema.parse(await req.json());
    const row = await celePocketTaskService.update(session.user.id, id, {
      title: body.title,
      notes: body.notes,
      priority: body.priority,
      status: body.status,
      dueAt: body.dueAt === undefined ? undefined : body.dueAt ? new Date(body.dueAt) : null,
      remindAt:
        body.remindAt === undefined ? undefined : body.remindAt ? new Date(body.remindAt) : null,
      timezone: body.timezone,
      recurrenceJson: body.recurrenceJson,
      planningHorizon: body.planningHorizon,
    });
    return NextResponse.json({
      success: true,
      data: { id: row.id, status: row.status, completedAt: row.completedAt?.toISOString() ?? null },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    await celePocketTaskService.delete(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Delete failed" },
      { status: 400 }
    );
  }
}
