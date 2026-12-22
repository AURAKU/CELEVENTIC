import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";
import { parsePaginationFromUrl, DEFAULT_LIMIT } from "@/lib/pagination";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const threadId = url.searchParams.get("thread");
  if (threadId) {
    const { page, limit } = parsePaginationFromUrl(req.url, {
      limit: DEFAULT_LIMIT,
      maxLimit: 200,
    });
    const result = await messageService.getThread(session.user.id, threadId, page, limit);
    return NextResponse.json({
      success: true,
      data: {
        ...result,
        items: result.items.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        })),
      },
    });
  }

  const { page, limit } = parsePaginationFromUrl(req.url, { limit: 12 });
  const q = url.searchParams.get("q")?.trim() || undefined;
  const inbox = await messageService.getInbox(session.user.id, page, limit, q);
  return NextResponse.json({ success: true, data: inbox });
}

const postSchema = z.object({
  recipientId: z.string().optional(),
  leadId: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().min(1).max(8000),
  threadId: z.string().optional(),
  attachmentId: z.string().min(1).max(120).optional(),
  replyToMessageId: z.string().min(1).optional(),
  clientMessageId: z.string().min(8).max(80).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await rateLimit(`celeme:send:${session.user.id}`, 60, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many messages. Wait a moment and try again." }, { status: 429 });
  }

  try {
    const body = postSchema.parse(await req.json());

    if (body.leadId) {
      const message = await messageService.replyToLead(
        session.user.id,
        body.leadId,
        body.body,
        {
          attachmentId: body.attachmentId,
          replyToMessageId: body.replyToMessageId,
          clientMessageId: body.clientMessageId,
        }
      );
      return NextResponse.json({ success: true, data: message });
    }

    const recipientId =
      body.recipientId ??
      (body.threadId?.startsWith("group:")
        ? session.user.id
        : body.threadId
          ? await messageService.resolveThreadRecipient(session.user.id, body.threadId)
          : null);

    if (!recipientId) {
      return NextResponse.json({ error: "recipientId or leadId required" }, { status: 400 });
    }

    const message = await messageService.send({
      senderId: session.user.id,
      recipientId,
      subject: body.subject,
      body: body.body,
      threadId: body.threadId,
      attachmentId: body.attachmentId,
      replyToMessageId: body.replyToMessageId,
      clientMessageId: body.clientMessageId,
    });

    return NextResponse.json({ success: true, data: message });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Send failed" },
      { status: 400 }
    );
  }
}
