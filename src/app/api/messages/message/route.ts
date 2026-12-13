import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

const editSchema = z.object({
  messageId: z.string().min(1),
  body: z.string().min(1).max(8000),
});

const deleteSchema = z.object({
  messageId: z.string().min(1),
});

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = editSchema.parse(await req.json());
    const updated = await messageService.editMessage(session.user.id, body.messageId, body.body);
    return NextResponse.json({
      success: true,
      data: { id: updated.id, body: updated.body, editedAt: updated.editedAt?.toISOString() ?? null },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Edit failed" }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = deleteSchema.parse(await req.json());
    await messageService.softDeleteMessage(session.user.id, body.messageId);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Delete failed" }, { status: 400 });
  }
}
