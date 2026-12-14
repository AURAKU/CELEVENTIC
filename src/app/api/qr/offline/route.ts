import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { offlineQrService } from "@/services/qr/offline-qr.service";
import { verifyEventAccess } from "@/lib/event-access";

/** Prefer Guest Entry Pass offline packs. This legacy route stays until clients stop calling it. */
const LEGACY_OFFLINE_HEADERS = {
  Deprecation: "true",
  /** Soft retirement signal. Prefer `/api/admission/offline` before a hard 410. */
  Sunset: "Sat, 14 Mar 2026 00:00:00 GMT",
  Link: '</api/admission/offline>; rel="successor-version"',
  "X-Celeventic-Prefer": "guest-entry-pass",
} as const;

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const eventId = new URL(req.url).searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId required" }, { status: 400 });

  try {
    await verifyEventAccess(eventId, session.user.id, session.user.role);
    const data = await offlineQrService.syncEventData(eventId);
    return NextResponse.json({ success: true, data }, { headers: LEGACY_OFFLINE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Access denied" },
      { status: 403, headers: LEGACY_OFFLINE_HEADERS }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();

    if (body.action === "register") {
      const schema = z.object({ eventId: z.string(), deviceName: z.string() });
      const data = schema.parse(body);
      await verifyEventAccess(data.eventId, session.user.id, session.user.role);
      const device = await offlineQrService.registerDevice(data.eventId, session.user.id, data.deviceName);
      return NextResponse.json({ success: true, data: device }, { status: 201, headers: LEGACY_OFFLINE_HEADERS });
    }

    if (body.action === "sync") {
      const schema = z.object({ deviceId: z.string() });
      const data = schema.parse(body);
      await offlineQrService.verifyDeviceAccess(data.deviceId, session.user.id);
      const result = await offlineQrService.syncCheckins(data.deviceId);
      return NextResponse.json({ success: true, data: result }, { headers: LEGACY_OFFLINE_HEADERS });
    }

    if (body.action === "bulk_checkin") {
      const schema = z.object({
        deviceId: z.string(),
        checkins: z.array(
          z.object({
            qrToken: z.string(),
            result: z.enum(["VALID", "INVALID", "ALREADY_USED", "EXPIRED", "WRONG_EVENT"]),
            guestId: z.string().optional(),
            ticketId: z.string().optional(),
          })
        ),
      });
      const data = schema.parse(body);
      await offlineQrService.verifyDeviceAccess(data.deviceId, session.user.id);
      const created = await offlineQrService.bulkRecordCheckins(data.deviceId, data.checkins);
      const result = await offlineQrService.syncCheckins(data.deviceId);
      return NextResponse.json(
        { success: true, data: { created: created.length, ...result } },
        { headers: LEGACY_OFFLINE_HEADERS }
      );
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400, headers: LEGACY_OFFLINE_HEADERS });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400, headers: LEGACY_OFFLINE_HEADERS });
    }
    return NextResponse.json({ error: "Offline QR operation failed" }, { status: 500, headers: LEGACY_OFFLINE_HEADERS });
  }
}
