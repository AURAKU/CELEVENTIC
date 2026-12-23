import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  threadId: z.string().min(1),
  recipientId: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = schema.parse(await req.json());
    const result = await messageService.emitTyping(session.user.id, body.threadId, body.recipientId);
    return NextResponse.json({ success: true, data: result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Typing failed" }, { status: 400 });
  }
}
