import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { activateDevice, listMyDevices, reassignDevice, registerByoDevice } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await listMyDevices(session.user.id);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (body?.action === "activate") {
      const data = await activateDevice({
        userId: session.user.id,
        activationCode: typeof body.activationCode === "string" ? body.activationCode : null,
        serialNumber: typeof body.serialNumber === "string" ? body.serialNumber : null,
        digitalCardId: typeof body.digitalCardId === "string" ? body.digitalCardId : null,
        name: typeof body.name === "string" ? body.name : null,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "byo") {
      const data = await registerByoDevice({
        userId: session.user.id,
        name: String(body.name ?? "Third-party NFC device"),
        nfcPublicToken: String(body.nfcPublicToken ?? ""),
        nfcDestinationUrl: String(body.nfcDestinationUrl ?? ""),
        digitalCardId: typeof body.digitalCardId === "string" ? body.digitalCardId : null,
      });
      return NextResponse.json({ success: true, data });
    }
    if (body?.action === "reassign" && typeof body.deviceId === "string") {
      const data = await reassignDevice({
        userId: session.user.id,
        deviceId: body.deviceId,
        digitalCardId: typeof body.digitalCardId === "string" ? body.digitalCardId : null,
        name: typeof body.name === "string" ? body.name : undefined,
      });
      return NextResponse.json({ success: true, data });
    }
    return NextResponse.json({ error: "Unknown device action." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Device action failed." },
      { status: 400 }
    );
  }
}
