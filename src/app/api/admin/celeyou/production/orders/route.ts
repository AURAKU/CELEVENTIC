import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  createProductionOrderWithJobs,
  importBatchFromCsv,
  listOrdersAndBatches,
} from "@/services/celeyou-production/batch.service";

export const dynamic = "force-dynamic";

const createOrderSchema = z.object({
  mode: z.enum(["order", "csv_import"]).default("order"),
  sourceType: z
    .enum(["INDIVIDUAL", "CORPORATE", "CONCIERGE", "SCHOOL", "INSTITUTION", "EVENT", "INTERNAL"])
    .default("INDIVIDUAL"),
  customerName: z.string().min(1).max(160),
  customerEmail: z.string().email().nullable().optional(),
  skuId: z.string().nullable().optional(),
  digitalCardIds: z.array(z.string()).optional(),
  priority: z.number().int().min(1).max(100).optional(),
  notes: z.string().max(1000).nullable().optional(),
  createBatch: z.boolean().optional(),
  batchName: z.string().max(160).nullable().optional(),
  requireCardRemovalBetweenJobs: z.boolean().optional(),
  qcSamplePercent: z.number().int().min(1).max(100).optional(),
  csvText: z.string().max(100_000).optional(),
});

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listOrdersAndBatches({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      status: url.searchParams.get("status"),
      batchId: url.searchParams.get("batchId"),
      search: url.searchParams.get("search"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid production order input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const requiredPerm =
    parsed.data.mode === "csv_import"
      ? Permission.PRODUCTION_BATCH_MANAGE
      : Permission.PRODUCTION_ORDERS_CREATE;
  const session = await requireProductionPermission(requiredPerm);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    if (parsed.data.mode === "csv_import") {
      const data = await importBatchFromCsv({
        batchName: parsed.data.batchName || `${parsed.data.customerName} CSV Batch`,
        customerName: parsed.data.customerName,
        sourceType: parsed.data.sourceType,
        skuId: parsed.data.skuId,
        csvText: parsed.data.csvText ?? "",
        requireCardRemovalBetweenJobs: parsed.data.requireCardRemovalBetweenJobs,
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data }, { status: 201 });
    }

    const data = await createProductionOrderWithJobs({
      sourceType: parsed.data.sourceType,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      skuId: parsed.data.skuId,
      digitalCardIds: parsed.data.digitalCardIds ?? [],
      priority: parsed.data.priority,
      notes: parsed.data.notes,
      createBatch: parsed.data.createBatch,
      batchName: parsed.data.batchName,
      requireCardRemovalBetweenJobs: parsed.data.requireCardRemovalBetweenJobs,
      qcSamplePercent: parsed.data.qcSamplePercent,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
