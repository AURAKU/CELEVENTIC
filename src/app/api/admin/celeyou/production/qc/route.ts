import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  listQualityQueueAndInspections,
  submitQualityInspection,
} from "@/services/celeyou-production/qc.service";

export const dynamic = "force-dynamic";

const checklistSchema = z.object({
  correctCustomer: z.boolean(),
  correctDigitalCard: z.boolean(),
  correctPhysicalProduct: z.boolean(),
  correctFrontArtwork: z.boolean(),
  correctBackArtwork: z.boolean(),
  correctCustomerPhoto: z.boolean(),
  correctPrintedName: z.boolean(),
  correctBranding: z.boolean(),
  correctQrDestination: z.boolean(),
  correctNfcDestination: z.boolean(),
  nfcReadbackVerified: z.boolean(),
  publicUrlReachable: z.boolean(),
  physicalConditionOk: z.boolean(),
  packagingConditionOk: z.boolean(),
});

const qcSubmitSchema = z.object({
  physicalCardId: z.string().min(1),
  jobId: z.string().nullable().optional(),
  checklist: checklistSchema,
  iphoneNfcTested: z.boolean().optional(),
  iphoneNfcPassed: z.boolean().nullable().optional(),
  androidNfcTested: z.boolean().optional(),
  androidNfcPassed: z.boolean().nullable().optional(),
  iphoneQrTested: z.boolean().optional(),
  iphoneQrPassed: z.boolean().nullable().optional(),
  androidQrTested: z.boolean().optional(),
  androidQrPassed: z.boolean().nullable().optional(),
  overallResult: z.enum(["PASSED", "FAILED", "QUARANTINED"]),
  quarantineReason: z.string().max(500).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  evidenceUrl: z.string().max(500).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listQualityQueueAndInspections({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      result: url.searchParams.get("result"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_QUALITY_APPROVE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = qcSubmitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid QC inspection input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await submitQualityInspection({
      ...parsed.data,
      inspectorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
