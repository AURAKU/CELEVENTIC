import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(8000).optional(),
  category: z.string().max(80).optional(),
  subcategory: z.string().max(80).optional(),
  brand: z.string().max(80).optional(),
  condition: z.enum(["NEW", "USED", "REFURBISHED"]).optional(),
  basePriceMinor: z.number().int().min(0),
  currency: z.string().min(3).max(3).optional(),
  primaryImageUrl: z.string().max(500).optional(),
  mediaUrls: z.array(z.string().max(500)).max(12).optional(),
  variant: z
    .object({
      title: z.string().max(80).optional(),
      attributes: z.record(z.string()).optional(),
      priceMinor: z.number().int().min(0).optional(),
      initialQty: z.number().int().min(0).optional(),
      moq: z.number().int().min(1).optional(),
    })
    .optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope");
  if (scope === "mine") {
    const session = await getSession();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const page = Number(url.searchParams.get("page") || "1");
    const data = await commerceRetailCatalogService.listMerchantProducts(session.user.id, page);
    return NextResponse.json({ success: true, data });
  }
  try {
    const data = await commerceRetailCatalogService.searchPublic({
      q: url.searchParams.get("q") || undefined,
      category: url.searchParams.get("category") || undefined,
      page: Number(url.searchParams.get("page") || "1"),
      pageSize: Number(url.searchParams.get("pageSize") || "24"),
    });
    return NextResponse.json({ success: true, data });
  } catch {
    return NextResponse.json({
      success: true,
      data: { items: [], total: 0, page: 1, pageSize: 24 },
      honesty: { fabricatedStock: false, catalogueUnavailable: true },
    });
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = createSchema.parse(await req.json());
    const data = await commerceRetailCatalogService.createProduct(session.user.id, body);
    return NextResponse.json({
      success: true,
      data: {
        productId: data.product.id,
        variantId: data.variant.id,
        skuCode: data.variant.skuCode,
        status: data.product.status,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 400 }
    );
  }
}
