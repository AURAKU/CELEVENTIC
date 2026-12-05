import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import {
  authenticateConnectAgentRequest,
  submitWorkstationCommandResult,
} from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

const resultSchema = z.object({
  outcome: z.enum(["SUCCEEDED", "FAILED", "WRITE_OUTCOME_UNKNOWN", "CANCELLED"]),
  adapterType: z.string().max(40).optional(),
  adapterVersion: z.string().max(40).optional(),
  deviceModel: z.string().max(120).optional(),
  uidHex: z.string().max(64).nullable().optional(),
  chipTechnology: z.string().max(64).nullable().optional(),
  detectedCapacityBytes: z.number().int().min(16).max(65536).nullable().optional(),
  observedPrimaryUri: z.string().max(500).nullable().optional(),
  readbackMatched: z.boolean().optional(),
  isSimulated: z.boolean().optional(),
  errorCode: z.string().max(64).nullable().optional(),
  message: z.string().max(1000).nullable().optional(),
  details: z.record(z.unknown()).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

    const parsed = resultSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid command result payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const data = await submitWorkstationCommandResult({
      workstationId: ws.id,
      commandId: id,
      ...parsed.data,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
