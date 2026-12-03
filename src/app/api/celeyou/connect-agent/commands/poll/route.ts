import { NextRequest, NextResponse } from "next/server";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  authenticateConnectAgentRequest,
  pollNextWorkstationCommand,
} from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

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

    const command = await pollNextWorkstationCommand(ws.id);
    return NextResponse.json({ success: true, data: { command } });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
