import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { ProductionHubError, toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { calculateNdefUriFootprint, bytesToHex } from "@/lib/celeyou-production/ndef";
import type { ChipTechnology } from "@/lib/celeyou-production/types";
import { startEncodingOperation } from "@/services/celeyou-production/encoding.service";
import { createSignedWorkstationCommand } from "@/services/celeyou-production/workstation.service";
import { assertDeviceCanPerform } from "@/lib/celeyou-production/device-gate";

export const dynamic = "force-dynamic";

const enqueueCommandSchema = z.object({
  workstationId: z.string().min(1),
  deviceId: z.string().min(1).nullable().optional(),
  operation: z.enum(["READ", "WRITE", "REWRITE", "FORMAT", "LOCK", "VERIFY", "DISCOVER", "RESET"]),
  physicalCardId: z.string().min(1).nullable().optional(),
  jobId: z.string().min(1).nullable().optional(),
  chipTechnology: z.string().optional(),
  detectedCapacityBytes: z.number().int().min(16).max(65536).nullable().optional(),
  allowOverwrite: z.boolean().optional(),
  lockConfirmationPhrase: z.string().optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

const OPERATION_PERMISSION: Record<string, Permission> = {
  READ: Permission.PRODUCTION_NFC_READ,
  DISCOVER: Permission.PRODUCTION_NFC_READ,
  VERIFY: Permission.PRODUCTION_NFC_VERIFY,
  WRITE: Permission.PRODUCTION_NFC_WRITE,
  REWRITE: Permission.PRODUCTION_NFC_REWRITE,
  FORMAT: Permission.PRODUCTION_NFC_FORMAT,
  LOCK: Permission.PRODUCTION_NFC_LOCK,
  RESET: Permission.PRODUCTION_WORKSTATION_MANAGE,
};

export async function POST(req: NextRequest) {
  const parsed = enqueueCommandSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workstation command input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const requiredPerm = OPERATION_PERMISSION[parsed.data.operation] ?? Permission.PRODUCTION_NFC_READ;
  const session = await requireProductionPermission(requiredPerm);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const correlationId = randomUUID();
    const { workstationId, deviceId, operation, physicalCardId, jobId } = parsed.data;

    if (operation === "LOCK" && parsed.data.lockConfirmationPhrase !== "LOCK_PERMANENTLY") {
      throw new ProductionHubError(
        "PERMISSION_DENIED",
        "Permanent locking requires explicit confirmation phrase LOCK_PERMANENTLY."
      );
    }

    const device = deviceId
      ? await prisma.hardwareDevice.findUnique({ where: { id: deviceId } })
      : null;
    const workstationRecord = await prisma.productionWorkstation.findUnique({
      where: { id: workstationId },
      select: { status: true, lastHeartbeatAt: true },
    });

    // Default-deny backend enforcement (not a UI label): connected + fresh heartbeat +
    // compatible status + explicitly SUPPORTED capability, or the command is refused.
    assertDeviceCanPerform({
      operation,
      workstationId,
      device,
      workstation: workstationRecord,
    });

    let encodingOpId: string | null = null;
    let expectedUrl: string | null = null;
    const payload: Record<string, unknown> = {
      transportId: device?.transportId ?? null,
      allowOverwrite: Boolean(parsed.data.allowOverwrite),
    };

    if (physicalCardId) {
      const card = await prisma.physicalCard.findUnique({ where: { id: physicalCardId } });
      if (!card) {
        throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.", {
          httpStatus: 404,
        });
      }
      expectedUrl = card.nfcDestinationUrl;

      if (operation === "WRITE" || operation === "REWRITE" || operation === "VERIFY" || operation === "FORMAT" || operation === "LOCK") {
        const op = await startEncodingOperation({
          physicalCardId: card.id,
          operatorUserId: session.user.id,
          adapterType: device?.adapterType ?? "pcsc",
          operationType: operation,
          workstationId,
          deviceId: device?.id ?? null,
          jobId: jobId ?? null,
          chipTechnology: (parsed.data.chipTechnology as ChipTechnology | undefined) ?? undefined,
          detectedCapacityBytes: parsed.data.detectedCapacityBytes ?? null,
          idempotencyKey: parsed.data.idempotencyKey,
          correlationId,
        });
        encodingOpId = op.id;

        if (operation === "WRITE" || operation === "REWRITE") {
          const footprint = calculateNdefUriFootprint(expectedUrl);
          payload.expectedUrl = expectedUrl;
          payload.ndefHex = bytesToHex(footprint.ndefMessage);
          payload.tlvHex = bytesToHex(footprint.tlv);
        } else if (operation === "VERIFY") {
          payload.expectedUrl = expectedUrl;
        }
      }
    }

    const command = await createSignedWorkstationCommand({
      workstationId,
      deviceId: device?.id ?? null,
      jobId: jobId ?? null,
      physicalCardId: physicalCardId ?? null,
      encodingOpId,
      operatorUserId: session.user.id,
      operation,
      payload,
      expectedUrl,
      idempotencyKey: parsed.data.idempotencyKey ? `cmd_${parsed.data.idempotencyKey}` : undefined,
    });

    return NextResponse.json({ success: true, data: command, correlationId }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
