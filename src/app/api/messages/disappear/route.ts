import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";
import { getThreadDisappear, setThreadDisappear, type DisappearSeconds } from "@/lib/celeme/thread-extras";

const schema = z.object({
  threadId: z.string().min(1).max(120),
  seconds: z.union([z.literal(0), z.literal(3600), z.literal(86400), z.literal(604800)]),
});

/** Per-thread disappearing timer. Not end-to-end encryption. */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const threadId = new URL(req.url).searchParams.get("threadId") ?? "";
  if (!threadId) return NextResponse.json({ error: "threadId required" }, { status: 400 });
  try {
    await messageService.assertThreadAccess(session.user.id, threadId);
    return NextResponse.json({
      success: true,
      data: { seconds: getThreadDisappear(threadId), endToEndEncryption: false },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Denied" }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = schema.parse(await req.json());
    await messageService.assertThreadAccess(session.user.id, body.threadId);
    const seconds = setThreadDisappear(body.threadId, body.seconds as DisappearSeconds);
    return NextResponse.json({
      success: true,
      data: { seconds, endToEndEncryption: false },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Update failed" }, { status: 400 });
  }
}
