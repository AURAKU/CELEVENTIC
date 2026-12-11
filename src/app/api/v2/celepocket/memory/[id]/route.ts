import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  content: z.string().min(1).max(4000).optional(),
  title: z.string().max(120).nullable().optional(),
  sensitivity: z.enum(["NORMAL", "SENSITIVE"]).optional(),
  allowModelTrain: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const data = await celePocketMemoryService.get(session.user.id, id);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Not found" },
      { status: 404 }
    );
  }
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const body = patchSchema.parse(await req.json());
    const row = await celePocketMemoryService.update(session.user.id, id, {
      content: body.content,
      title: body.title,
      sensitivity: body.sensitivity,
      allowModelTrain: body.allowModelTrain,
      expiresAt: body.expiresAt === undefined ? undefined : body.expiresAt ? new Date(body.expiresAt) : null,
    });
    return NextResponse.json({ success: true, data: { id: row.id } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    await celePocketMemoryService.delete(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Delete failed" },
      { status: 400 }
    );
  }
}
