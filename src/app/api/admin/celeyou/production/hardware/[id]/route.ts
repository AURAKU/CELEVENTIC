import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { recordProductionAuditEvent } from "@/services/celeyou-production/audit.service";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  compatibilityStatus: z
    .enum([
      "VERIFIED",
      "PARTIALLY_SUPPORTED",
      "READ_ONLY",
      "DRIVER_REQUIRED",
      "SDK_REQUIRED",
      "UNTESTED",
      "UNSUPPORTED",
      "INCOMPATIBLE",
    ])
    .optional(),
  testedAdapterVersion: z.string().max(60).nullable().optional(),
  knownLimitations: z.string().max(1000).nullable().optional(),
  driverRequirements: z.string().max(500).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireProductionPermission(Permission.PRODUCTION_HARDWARE_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.hardwareCompatibility.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Compatibility profile not found." }, { status: 404 });
    }

    const nextStatus = parsed.data.compatibilityStatus ?? existing.compatibilityStatus;
    const nextAdapterVer =
      parsed.data.testedAdapterVersion !== undefined
        ? parsed.data.testedAdapterVersion
        : existing.testedAdapterVersion;

    if (nextStatus === "VERIFIED" && !nextAdapterVer?.trim()) {
      return NextResponse.json(
        { error: "testedAdapterVersion is required before marking hardware VERIFIED." },
        { status: 400 }
      );
    }

    if (nextStatus === "READ_ONLY" && (existing.canWrite || existing.canNdef)) {
      return NextResponse.json(
        { error: "READ_ONLY profile cannot retain write/NDEF flags." },
        { status: 400 }
      );
    }

    const updated = await prisma.hardwareCompatibility.update({
      where: { id },
      data: {
        compatibilityStatus: nextStatus,
        testedAdapterVersion: nextAdapterVer,
        knownLimitations:
          parsed.data.knownLimitations !== undefined
            ? parsed.data.knownLimitations
            : existing.knownLimitations,
        driverRequirements:
          parsed.data.driverRequirements !== undefined
            ? parsed.data.driverRequirements
            : existing.driverRequirements,
        lastVerifiedAt: nextStatus === "VERIFIED" ? new Date() : existing.lastVerifiedAt,
      },
    });

    await recordProductionAuditEvent({
      operatorUserId: session.user.id,
      operationType: "HARDWARE_COMPATIBILITY_PATCHED",
      previousState: existing.compatibilityStatus,
      resultingState: updated.compatibilityStatus,
      adapterVersion: updated.testedAdapterVersion,
      summary: `Patched compatibility profile ${updated.manufacturer} ${updated.model} -> ${updated.compatibilityStatus}`,
      mirrorPlatformAudit: true,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
