import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await messageService.listGroupsForUser(session.user.id);
  return NextResponse.json({ success: true, data: { items } });
}

const createSchema = z.object({
  name: z.string().min(2).max(80),
  memberIds: z.array(z.string().min(1)).max(49).default([]),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    const group = await messageService.createGroup(session.user.id, body.name, body.memberIds);
    return NextResponse.json({
      success: true,
      data: { id: group.id, name: group.name, threadId: `group:${group.id}` },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Create failed" }, { status: 400 });
  }
}

const adminSchema = z.object({
  groupId: z.string().min(1),
  action: z.enum(["add", "remove"]),
  memberIds: z.array(z.string().min(1)).min(1).max(40).optional(),
  memberId: z.string().min(1).optional(),
});

/** Group administration — OWNER/ADMIN only. */
export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = adminSchema.parse(await req.json());
    if (body.action === "add") {
      const result = await messageService.addGroupMembers(
        session.user.id,
        body.groupId,
        body.memberIds ?? []
      );
      return NextResponse.json({ success: true, data: result });
    }
    if (!body.memberId) {
      return NextResponse.json({ error: "memberId required to remove" }, { status: 400 });
    }
    const result = await messageService.removeGroupMember(
      session.user.id,
      body.groupId,
      body.memberId
    );
    return NextResponse.json({ success: true, data: result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Admin failed" }, { status: 400 });
  }
}
