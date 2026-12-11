import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deviceActorId, deviceRequestHasLocation } from "@/services/celefind/devices.service";

export async function requireCeleFindDeviceOwner(): Promise<
  { ok: true; ownerUserId: string } | { ok: false; response: NextResponse }
> {
  const session = await getSession();
  const ownerUserId = deviceActorId(session?.user?.id);
  if (!ownerUserId) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { ok: true, ownerUserId };
}

export async function readDeviceBody(req: Request): Promise<
  { ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }
> {
  const body = await req.json().catch(() => null);
  if (deviceRequestHasLocation(body)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "A device record does not accept a location." },
        { status: 400 }
      ),
    };
  }
  const record =
    body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  return { ok: true, body: record };
}

export function deviceJson(data: { httpStatus: number }) {
  return NextResponse.json({ success: data.httpStatus === 200, data }, { status: data.httpStatus });
}
