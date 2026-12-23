import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { createAuditLog } from "@/lib/audit";
import {
  getMediaScanQueueSnapshot,
  processPendingMediaScans,
} from "@/lib/ecosystem/media-scan-processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const snapshot = await getMediaScanQueueSnapshot();
  return NextResponse.json({ success: true, data: snapshot });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if ("scanStatus" in body || "markClean" in body || "forceClean" in body) {
    return NextResponse.json(
      { error: "Administrators cannot mark unscanned media as clean." },
      { status: 403 }
    );
  }

  const limit = typeof body.limit === "number" ? body.limit : 10;
  const result = await processPendingMediaScans(limit);
  await createAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "PrivateMediaScanQueue",
    entityId: "pending",
    details: {
      event: "admin_media_scan_retry",
      processed: result.processed,
      scannerAvailable: result.scannerAvailable,
    },
  });
  const snapshot = await getMediaScanQueueSnapshot();
  return NextResponse.json({ success: true, data: { result, snapshot } });
}
