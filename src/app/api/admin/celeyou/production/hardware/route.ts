import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  listHardwareCompatibilityAndDevices,
  upsertHardwareCompatibilityProfile,
} from "@/services/celeyou-production/hardware-registry.service";

export const dynamic = "force-dynamic";

const upsertSchema = z.object({
  manufacturer: z.string().min(1).max(120),
  model: z.string().min(1).max(120),
  vendorId: z.string().max(16).nullable().optional(),
  productId: z.string().max(16).nullable().optional(),
  firmwarePattern: z.string().max(80).nullable().optional(),
  driverRequirements: z.string().max(500).nullable().optional(),
  osSupport: z.array(z.string()).default([]),
  connectionProtocol: z.string().min(2).max(120),
  adapterType: z.enum([
    "pcsc",
    "usb-hid",
    "usb-serial",
    "native-usb",
    "manufacturer-sdk",
    "browser-web",
  ]),
  supportedChips: z.array(z.string()).default([]),
  canRead: z.boolean(),
  canWrite: z.boolean(),
  canNdef: z.boolean(),
  canFormat: z.boolean(),
  canLock: z.boolean(),
  testedAdapterVersion: z.string().max(60).nullable().optional(),
  compatibilityStatus: z.enum([
    "VERIFIED",
    "PARTIALLY_SUPPORTED",
    "READ_ONLY",
    "DRIVER_REQUIRED",
    "SDK_REQUIRED",
    "UNTESTED",
    "UNSUPPORTED",
    "INCOMPATIBLE",
  ]),
  knownLimitations: z.string().max(1000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const data = await listHardwareCompatibilityAndDevices({
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      status: url.searchParams.get("status"),
      adapterType: url.searchParams.get("adapterType"),
      search: url.searchParams.get("search"),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireProductionPermission(Permission.PRODUCTION_HARDWARE_MANAGE);
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = upsertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid compatibility profile input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await upsertHardwareCompatibilityProfile({
      ...parsed.data,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
