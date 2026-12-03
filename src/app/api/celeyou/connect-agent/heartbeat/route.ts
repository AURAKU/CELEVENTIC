import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  authenticateConnectAgentRequest,
  processAgentHeartbeat,
} from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

const deviceSchema = z.object({
  adapterType: z.string().min(1).max(40),
  transportId: z.string().min(1).max(200),
  manufacturer: z.string().min(1).max(120),
  model: z.string().min(1).max(120),
  vendorId: z.string().max(16).nullable().optional(),
  productId: z.string().max(16).nullable().optional(),
  serialNumber: z.string().max(120).nullable().optional(),
  firmwareVersion: z.string().max(60).nullable().optional(),
  capabilities: z.record(z.string()),
  diagnostics: z.record(z.unknown()).optional(),
  isSimulated: z.boolean().optional(),
});

const heartbeatSchema = z.object({
  osPlatform: z.string().max(60).nullable().optional(),
  osArch: z.string().max(40).nullable().optional(),
  appVersion: z.string().max(40).nullable().optional(),
  protocolVersion: z.string().max(20).nullable().optional(),
  devices: z.array(deviceSchema).max(32),
  diagnostics: z.record(z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const wsId = req.headers.get("x-celeyou-workstation-id");
    const authHeader = req.headers.get("authorization");
    const secret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const sessionToken = req.headers.get("x-celeyou-session-token");

    const ws = await authenticateConnectAgentRequest({
      workstationId: wsId,
      workstationSecret: secret,
      sessionToken,
    });

    const rl = await rateLimit(`celeyou-agent-hb:${ws.id}`, 120, 60);
    if (!rl.success) {
      return NextResponse.json({ error: "Heartbeat rate limit exceeded." }, { status: 429 });
    }

    const parsed = heartbeatSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid heartbeat payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = await processAgentHeartbeat({
      workstationId: ws.id,
      ...parsed.data,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
