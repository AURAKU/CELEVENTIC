import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  threadId: z.string().min(1).max(120),
  cardId: z.string().min(1).max(80),
});

/** Shares an owned published CeleYou card URL. Not a government credential. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`celeme:share-card:${session.user.id}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many card shares. Wait a moment and try again." }, { status: 429 });
  }

  try {
    const body = schema.parse(await req.json());
    const message = await messageService.shareCeleYouCard(session.user.id, body.threadId, body.cardId);
    return NextResponse.json({ success: true, data: message, governmentCredential: false });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Card share failed", governmentCredential: false },
      { status: 400 }
    );
  }
}
