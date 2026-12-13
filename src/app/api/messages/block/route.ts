import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

const schema = z.object({
  userId: z.string().min(1),
  reason: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = schema.parse(await req.json());
    await messageService.blockUser(session.user.id, body.userId, body.reason);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Block failed" },
      { status: 400 }
    );
  }
}
