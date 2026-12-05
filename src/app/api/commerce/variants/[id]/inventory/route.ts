import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  deltaAvailable: z.number().int(),
  reason: z.string().max(200).optional(),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const body = bodySchema.parse(await req.json());
    const data = await commerceRetailCatalogService.adjustInventory(
      session.user.id,
      id,
      body.deltaAvailable,
      body.reason
    );
    return NextResponse.json({
      success: true,
      data: {
        availableQty: data.availableQty,
        reservedQty: data.reservedQty,
        soldQty: data.soldQty,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Adjust failed" },
      { status: 400 }
    );
  }
}
