import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  calculateNdefUriFootprint,
  checkCapacityForChip,
  hexToBytes,
  inspectTagState,
} from "@/lib/celeyou-production/ndef";
import type { ChipTechnology } from "@/lib/celeyou-production/types";

export const dynamic = "force-dynamic";

const inspectSchema = z.object({
  expectedUrl: z.string().url().max(500),
  chipTechnology: z
    .enum([
      "NTAG213",
      "NTAG215",
      "NTAG216",
      "MIFARE_ULTRALIGHT",
      "MIFARE_ULTRALIGHT_C",
      "NFC_TYPE_4",
      "NFC_TYPE_5",
      "MIFARE_CLASSIC_1K",
      "MIFARE_CLASSIC_4K",
      "UNKNOWN",
    ])
    .default("NTAG213"),
  detectedCapacityBytes: z.number().int().min(16).max(65536).nullable().optional(),
  capabilityContainerHex: z.string().max(32).nullable().optional(),
  tlvMemoryHex: z.string().max(16384).nullable().optional(),
  ndefHex: z.string().max(16384).nullable().optional(),
  hardwareLocked: z.boolean().optional(),
  passwordProtected: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = inspectSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid NDEF inspection input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const footprint = calculateNdefUriFootprint(parsed.data.expectedUrl);
    const chip = parsed.data.chipTechnology as ChipTechnology;
    const capacity = checkCapacityForChip(
      footprint.tlvBytes,
      chip,
      parsed.data.detectedCapacityBytes
    );
    const report = inspectTagState({
      chipTechnology: chip,
      capabilityContainerBytes: parsed.data.capabilityContainerHex
        ? hexToBytes(parsed.data.capabilityContainerHex)
        : null,
      tlvMemoryBytes: parsed.data.tlvMemoryHex ? hexToBytes(parsed.data.tlvMemoryHex) : null,
      ndefBytes: parsed.data.ndefHex ? hexToBytes(parsed.data.ndefHex) : null,
      detectedCapacityBytes: parsed.data.detectedCapacityBytes,
      hardwareLocked: parsed.data.hardwareLocked,
      passwordProtected: parsed.data.passwordProtected,
      expectedUrl: parsed.data.expectedUrl,
    });

    return NextResponse.json({
      success: true,
      data: {
        footprint: {
          ndefBytes: footprint.ndefBytes,
          tlvBytes: footprint.tlvBytes,
          ndefHex: footprint.ndefHex,
          tlvHex: footprint.tlvHex,
        },
        capacity,
        report,
      },
    });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
