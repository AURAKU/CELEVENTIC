import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  dispatchPackage,
  listFulfillmentAndWarranty,
  markDispatchDelivered,
  packageCardForDispatch,
} from "@/services/celeyou-production/fulfillment.service";

export const dynamic = "force-dynamic";

const dispatchActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("PACKAGE"),
    physicalCardId: z.string().min(1),
    recipientName: z.string().min(2).max(160),
    destinationAddress: z.string().min(4).max(400),
    notes: z.string().max(400).nullable().optional(),
  }),
  z.object({
    action: z.literal("DISPATCH"),
    dispatchId: z.string().min(1),
    carrier: z.string().min(2).max(80),
    trackingNumber: z.string().min(2).max(120),
  }),
  z.object({
    action: z.literal("DELIVER"),
    dispatchId: z.string().min(1),
  }),
]);

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const url = new URL(req.url);
    const data = await listFulfillmentAndWarranty({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      dispatchStatus: url.searchParams.get("dispatchStatus"),
      claimStatus: url.searchParams.get("claimStatus"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_DISPATCH_MANAGE);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = dispatchActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid dispatch action.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const d = parsed.data;
    if (d.action === "PACKAGE") {
      const rec = await packageCardForDispatch({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: rec }, { status: 201 });
    }
    if (d.action === "DISPATCH") {
      const rec = await dispatchPackage({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: rec });
    }
    const rec = await markDispatchDelivered({
      dispatchId: d.dispatchId,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data: rec });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
