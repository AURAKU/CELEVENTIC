import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  threadId: z.string().min(1).max(120),
  intentId: z.string().min(1).max(80),
});

/** Shares an owned CelePay draft into a conversation. Does not move money. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`celeme:share-draft:${session.user.id}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many draft shares. Wait a moment and try again." }, { status: 429 });
  }

  try {
    const body = schema.parse(await req.json());
    const message = await messageService.shareCelePayDraft(session.user.id, body.threadId, body.intentId);
    return NextResponse.json({
      success: true,
      data: message,
      journalWritten: false,
      moneyMoved: false,
      providerCalled: false,
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Draft share failed",
        journalWritten: false,
        moneyMoved: false,
        providerCalled: false,
      },
      { status: 400 }
    );
  }
}
