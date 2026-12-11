import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  targetUserId: z.string().optional(),
  threadId: z.string().optional(),
  messageId: z.string().optional(),
  category: z.enum(["spam", "harassment", "scam", "inappropriate", "other"]),
  details: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = schema.parse(await req.json());
    const report = await messageService.reportSafety({
      reporterUserId: session.user.id,
      targetUserId: body.targetUserId,
      threadId: body.threadId,
      messageId: body.messageId,
      category: body.category,
      details: body.details,
    });
    return NextResponse.json({ success: true, data: { id: report.id } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Report failed" },
      { status: 400 }
    );
  }
}
