import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  activateCelePalmDevice,
  authenticateCelePalmDevice,
  listCelePalmDevices,
  listCelePalmSecurityHistory,
  registerCelePalmDevice,
  revokeCelePalmCredential,
  revokeCelePalmDevice,
} from "@/services/celepalm/lifecycle.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const page = Number(url.searchParams.get("page") || "1") || 1;
  if (url.searchParams.get("history") === "1") {
    const data = await listCelePalmSecurityHistory(session.user.id, page, 20);
    return NextResponse.json({ success: true, data: { ...data, templatesStored: false } });
  }
  const data = await listCelePalmDevices(session.user.id, page, 20);
  return NextResponse.json({ success: true, data: { ...data, templatesStored: false } });
}

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("register"),
    label: z.string().min(1).max(80),
    hardwareClass: z.string().min(1).max(80),
    publicKeyRef: z.string().min(8).max(200),
  }),
  z.object({ action: z.literal("activate"), deviceId: z.string().min(1).max(80) }),
  z.object({ action: z.literal("revoke"), deviceId: z.string().min(1).max(80) }),
  z.object({
    action: z.literal("authenticate"),
    deviceId: z.string().min(1).max(80),
    publicKeyRef: z.string().min(8).max(200),
    nonce: z.string().min(8).max(80),
    transactionRef: z.string().max(120).optional(),
  }),
  z.object({ action: z.literal("revoke-credential"), credentialId: z.string().min(1).max(80) }),
]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid device action." }, { status: 400 });
  try {
    if (parsed.data.action === "register") {
      const device = await registerCelePalmDevice({
        ownerUserId: session.user.id,
        label: parsed.data.label,
        hardwareClass: parsed.data.hardwareClass,
        publicKeyRef: parsed.data.publicKeyRef,
      });
      return NextResponse.json({ success: true, data: { device, templatesStored: false } });
    }
    if (parsed.data.action === "activate") {
      const device = await activateCelePalmDevice(session.user.id, parsed.data.deviceId);
      return NextResponse.json({ success: true, data: { device, templatesStored: false } });
    }
    if (parsed.data.action === "authenticate") {
      const result = await authenticateCelePalmDevice({
        ownerUserId: session.user.id,
        deviceId: parsed.data.deviceId,
        publicKeyRef: parsed.data.publicKeyRef,
        nonce: parsed.data.nonce,
        transactionRef: parsed.data.transactionRef,
      });
      return NextResponse.json({
        success: true,
        data: { ...result, templatesStored: false, authorizesPayments: false },
      });
    }
    if (parsed.data.action === "revoke-credential") {
      const credential = await revokeCelePalmCredential(session.user.id, parsed.data.credentialId);
      return NextResponse.json({ success: true, data: { credential, templatesStored: false } });
    }
    const device = await revokeCelePalmDevice(session.user.id, parsed.data.deviceId);
    return NextResponse.json({ success: true, data: { device, templatesStored: false } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Device action failed" },
      { status: 400 }
    );
  }
}
