import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { attemptTerminalEventAdmission } from "@/services/celepalm/event-admission-terminal.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  terminalId: z.string().min(1).max(120),
  terminalSecret: z.string().min(8).max(200),
  eventId: z.string().min(1).max(120),
  passToken: z.string().max(500).optional(),
  legacyToken: z.string().max(500).optional(),
  code: z.string().max(80).optional(),
  dryRun: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid terminal admission payload." }, { status: 400 });

  const data = await attemptTerminalEventAdmission({
    operatorUserId: session.user.id,
    ...parsed.data,
  });
  return NextResponse.json({ success: true, data });
}