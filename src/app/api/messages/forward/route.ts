import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  messageId: z.string().min(1).max(80),
  targetThreadId: z.string().min(1).max(120),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`celeme:forward:${session.user.id}`, 30, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many forwards. Wait a moment and try again." }, { status: 429 });
  }

  try {
    const body = schema.parse(await req.json());
    const message = await messageService.forwardMessage(session.user.id, body.messageId, body.targetThreadId);
    return NextResponse.json({ success: true, data: message });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Forward failed" },
      { status: 400 }
    );
  }
}
