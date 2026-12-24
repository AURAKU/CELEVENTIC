import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { invokeCeleAiTool, listCeleAiTools } from "@/lib/celeai/action-registry";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: {
      remoteModelRan: false,
      tools: listCeleAiTools(),
    },
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`celeai:actions:${session.user.id}`, 30, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many assistant requests." }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as {
    toolId?: string;
    instruction?: string;
    confirm?: boolean;
  } | null;
  const toolId = typeof body?.toolId === "string" ? body.toolId : "pocket.command";
  const instruction = typeof body?.instruction === "string" ? body.instruction : "";
  if (!instruction.trim()) {
    return NextResponse.json({ error: "Provide an instruction." }, { status: 400 });
  }

  const result = await invokeCeleAiTool({
    actorUserId: session.user.id,
    toolId,
    instruction,
    confirm: body?.confirm === true,
    correlationId: `celeai_${Date.now()}`,
  });
  return NextResponse.json({ success: result.allowed, data: result });
}
