import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z.string().min(1).max(80),
  attributes: z.record(z.string()).optional(),
  priceMinor: z.number().int().min(0),
  initialQty: z.number().int().min(0).optional(),
  moq: z.number().int().min(1).optional(),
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
    const data = await commerceRetailCatalogService.addVariant(session.user.id, id, body);
    return NextResponse.json({
      success: true,
      data: {
        variantId: data.id,
        skuCode: data.skuCode,
        availableQty: data.inventory?.availableQty ?? 0,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Variant create failed" },
      { status: 400 }
    );
  }
}
