import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  approvePrintJob,
  createPrintArtworkProfile,
  generatePrintJobArtwork,
  listPrintStudioData,
} from "@/services/celeyou-production/print.service";

export const dynamic = "force-dynamic";

const printActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_PROFILE"),
    name: z.string().min(2).max(120),
    supplierName: z.string().max(120).nullable().optional(),
    cardOrientation: z.enum(["LANDSCAPE", "PORTRAIT"]).default("LANDSCAPE"),
    widthMm: z.number().positive().optional(),
    heightMm: z.number().positive().optional(),
    bleedMm: z.number().min(0).max(10).default(2),
    safeMarginMm: z.number().min(1).max(15).default(3),
    cornerRadiusMm: z.number().min(0).max(10).optional(),
    dpi: z.number().int().min(150).max(1200).optional(),
  }),
  z.object({
    action: z.literal("GENERATE_JOB"),
    digitalCardId: z.string().min(1),
    physicalCardId: z.string().nullable().optional(),
    jobId: z.string().nullable().optional(),
    profileId: z.string().nullable().optional(),
    exportFormat: z.enum(["SVG", "PNG", "PDF"]).default("PDF"),
    confirmQrRegeneration: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("APPROVE_JOB"),
    printJobId: z.string().min(1),
  }),
]);

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listPrintStudioData({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      status: url.searchParams.get("status"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_PRINT_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = printActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid print studio payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const d = parsed.data;
    if (d.action === "CREATE_PROFILE") {
      const profile = await createPrintArtworkProfile({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: profile }, { status: 201 });
    }
    if (d.action === "GENERATE_JOB") {
      const job = await generatePrintJobArtwork({ ...d, actorUserId: session.user.id });
      return NextResponse.json({ success: true, data: job }, { status: 201 });
    }
    const approved = await approvePrintJob({
      printJobId: d.printJobId,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data: approved });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
