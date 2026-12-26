import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { VISIBLE_PALM_DESCRIPTOR_VERSION } from "@/lib/celepalm/camera-descriptor";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";
import { verifyCeleYouAccountWithPalm } from "@/services/celepalm/account-verification.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const probeSchema = z.object({
  version: z.literal(VISIBLE_PALM_DESCRIPTOR_VERSION),
  palmSide: z.enum(["LEFT", "RIGHT"]),
  width: z.number().int().min(8).max(4096),
  height: z.number().int().min(8).max(4096),
  meanLuma: z.number(),
  sharpness: z.number(),
  centerFill: z.number(),
  histogram: z.array(z.number()).min(8).max(32),
  capturedAtIso: z.string().max(40),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const claims = refuseCelePalmClientClaims(raw);
  if (!claims.ok) {
    return NextResponse.json({ error: claims.code, accountVerified: false }, { status: 400 });
  }
  const parsed = probeSchema.safeParse((raw as { probe?: unknown })?.probe ?? raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification probe." }, { status: 400 });
  }
  const data = await verifyCeleYouAccountWithPalm({
    userId: session.user.id,
    probe: parsed.data,
  });
  return NextResponse.json({ success: true, data });
}