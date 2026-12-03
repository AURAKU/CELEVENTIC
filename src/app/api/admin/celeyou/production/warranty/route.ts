import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  listFulfillmentAndWarranty,
  openWarrantyOrReturnClaim,
  resolveWarrantyClaimWithReplacement,
} from "@/services/celeyou-production/fulfillment.service";
import { provisionTrackerForPhysicalCard } from "@/services/celeyou-production/tracker.service";

export const dynamic = "force-dynamic";

const warrantyActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("OPEN_CLAIM"),
    physicalCardId: z.string().min(1),
    claimType: z.enum(["WARRANTY", "RETURN", "DEFECT", "LOST", "STOLEN"]),
    reason: z.string().min(8).max(500),
  }),
  z.object({
    action: z.literal("RESOLVE_CLAIM"),
    claimId: z.string().min(1),
    resolution: z.enum(["APPROVE_REPLACE", "APPROVE_NO_REPLACE", "REJECT"]),
    resolutionNotes: z.string().min(4).max(500),
  }),
  z.object({
    action: z.literal("PROVISION_TRACKER"),
    physicalCardId: z.string().min(1),
    trackerManufacturer: z.string().min(2).max(100),
    trackerModel: z.string().min(2).max(100),
    ecosystem: z.enum(["APPLE_FIND_MY", "GOOGLE_FIND_HUB", "PROPRIETARY", "DUAL_VERIFIED"]),
    certificationEvidence: z.string().max(400).nullable().optional(),
    hardwareSerial: z.string().max(120).nullable().optional(),
    batterySpec: z.string().max(120).nullable().optional(),
    chargingMethod: z.string().max(120).nullable().optional(),
    setupInstructions: z.string().max(600).nullable().optional(),
    nfcIndependentConfirmed: z.boolean(),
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
      claimStatus: url.searchParams.get("claimStatus"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const parsed = warrantyActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid warranty/tracker payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const requiredPerm =
    parsed.data.action === "RESOLVE_CLAIM"
      ? Permission.PRODUCTION_CARD_REPLACE
      : parsed.data.action === "OPEN_CLAIM"
        ? Permission.PRODUCTION_CARD_REVOKE
        : Permission.PRODUCTION_MANAGE;

  const session = await requireProductionPermission(requiredPerm);
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const d = parsed.data;
    if (d.action === "OPEN_CLAIM") {
      const claim = await openWarrantyOrReturnClaim({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: claim }, { status: 201 });
    }
    if (d.action === "RESOLVE_CLAIM") {
      const claim = await resolveWarrantyClaimWithReplacement({
        ...d,
        actorUserId: session.user.id,
      });
      return NextResponse.json({ success: true, data: claim });
    }
    const tracker = await provisionTrackerForPhysicalCard({
      ...d,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data: tracker }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
