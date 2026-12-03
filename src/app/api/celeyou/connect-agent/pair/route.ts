import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { toProductionErrorPayload } from "@/lib/celeyou-production/errors";
import { pairWorkstationWithCode } from "@/services/celeyou-production/workstation.service";

export const dynamic = "force-dynamic";

const pairSchema = z.object({
  workstationCode: z.string().min(3).max(32),
  pairingCode: z.string().min(8).max(32),
  hostname: z.string().max(120).nullable().optional(),
  osPlatform: z.string().max(60).nullable().optional(),
  osArch: z.string().max(40).nullable().optional(),
  appVersion: z.string().max(40).nullable().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = await rateLimit(`celeyou-agent-pair:${ip}`, 15, 60);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many pairing attempts. Wait 60 seconds before retrying." },
      { status: 429 }
    );
  }

  const parsed = pairSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workstation pairing request.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await pairWorkstationWithCode(parsed.data);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const err = toProductionErrorPayload(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
