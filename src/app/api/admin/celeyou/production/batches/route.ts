import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  claimNextJobForWorkstation,
  getBatchCompletionReport,
  updateBatchState,
} from "@/services/celeyou-production/batch.service";

export const dynamic = "force-dynamic";

const batchActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CLAIM_NEXT"),
    workstationId: z.string().min(1),
    batchId: z.string().nullable().optional(),
    previousCardRemovedConfirmed: z.boolean(),
  }),
  z.object({
    action: z.enum(["PAUSE", "RESUME", "COMPLETE", "RETRY_FAILED"]),
    batchId: z.string().min(1),
  }),
  z.object({
    action: z.literal("REPORT"),
    batchId: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const parsed = batchActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid batch action payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const requiredPerm =
    parsed.data.action === "REPORT"
      ? Permission.PRODUCTION_VIEW
      : parsed.data.action === "CLAIM_NEXT"
        ? Permission.PRODUCTION_ORDERS_ASSIGN
        : Permission.PRODUCTION_BATCH_MANAGE;

  const session = await requireProductionPermission(requiredPerm);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    if (parsed.data.action === "CLAIM_NEXT") {
      const job = await claimNextJobForWorkstation({
        workstationId: parsed.data.workstationId,
        batchId: parsed.data.batchId,
        operatorUserId: session.user.id,
        previousCardRemovedConfirmed: parsed.data.previousCardRemovedConfirmed,
      });
      return NextResponse.json({ success: true, data: job });
    }
    if (parsed.data.action === "REPORT") {
      const report = await getBatchCompletionReport(parsed.data.batchId);
      return NextResponse.json({ success: true, data: report });
    }

    const updated = await updateBatchState({
      batchId: parsed.data.batchId,
      action: parsed.data.action,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
