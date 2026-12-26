import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { messageService } from "@/services/messages/message.service";
import { parsePaginationFromUrl } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: 50, maxLimit: 50 });
  const data = await messageService.listGroupsForUser(session.user.id, page, limit);
  return NextResponse.json({ success: true, data });
}

const createSchema = z.object({
  name: z.string().min(2).max(80),
  memberIds: z.array(z.string().min(1)).max(49).default([]),
  eventId: z.string().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    const group = await messageService.createGroup(
      session.user.id,
      body.name,
      body.memberIds,
      body.eventId
    );
    return NextResponse.json({
      success: true,
      data: {
        id: group.id,
        name: group.name,
        threadId: `group:${group.id}`,
        eventId: "eventId" in group ? group.eventId : null,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Create failed" }, { status: 400 });
  }
}

const adminSchema = z.object({
  groupId: z.string().min(1),
  action: z.enum(["add", "remove", "leave", "profile"]),
  memberIds: z.array(z.string().min(1)).min(1).max(40).optional(),
  memberId: z.string().min(1).optional(),
  name: z.string().min(2).max(80).optional(),
  avatarUrl: z.string().url().nullable().optional(),
});

/** Group administration — OWNER/ADMIN for add/remove/profile; any member may leave. */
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
    if (body.action === "leave") {
      const result = await messageService.leaveGroup(session.user.id, body.groupId);
      return NextResponse.json({ success: true, data: result });
    }
    if (body.action === "profile") {
      const group = await messageService.updateGroupProfile(session.user.id, body.groupId, {
        name: body.name,
        avatarUrl: body.avatarUrl,
      });
      return NextResponse.json({
        success: true,
        data: { id: group.id, name: group.name, avatarUrl: group.avatarUrl },
      });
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
