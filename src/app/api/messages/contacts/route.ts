import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await messageService.listMessagableContacts(session.user.id, 40);
  return NextResponse.json({ success: true, data: { items } });
}
