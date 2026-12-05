import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

export const dynamic = "force-dynamic";

const addSchema = z.object({
  url: z.string().min(1).max(500),
  kind: z.enum(["IMAGE", "VIDEO"]).optional(),
  makePrimary: z.boolean().optional(),
});

const reorderSchema = z.object({
  action: z.literal("reorder"),
  orderedMediaIds: z.array(z.string()).min(1).max(24),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const json = await req.json();
    if (json?.action === "reorder") {
      const body = reorderSchema.parse(json);
      await commerceRetailCatalogService.reorderProductMedia(
        session.user.id,
        id,
        body.orderedMediaIds
      );
      return NextResponse.json({ success: true });
    }
    const body = addSchema.parse(json);
    const data = await commerceRetailCatalogService.addProductMedia(session.user.id, id, body);
    return NextResponse.json({ success: true, data: { mediaId: data.id, url: data.url } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Media update failed" },
      { status: 400 }
    );
  }
}
