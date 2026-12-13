import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceWishlistService } from "@/services/commerce/wishlist.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const data = await commerceWishlistService.listSaved(session.user.id, {
    page: Number(url.searchParams.get("page") || "1"),
    collectionId: url.searchParams.get("collectionId") || undefined,
  });
  return NextResponse.json({ success: true, data });
}

const bodySchema = z.object({
  productId: z.string().min(1),
  collectionId: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = bodySchema.parse(await req.json());
    const data = await commerceWishlistService.saveProduct(
      session.user.id,
      body.productId,
      body.collectionId
    );
    return NextResponse.json({ success: true, data: { id: data.id } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  if (!productId) return NextResponse.json({ error: "productId required" }, { status: 400 });
  await commerceWishlistService.removeProduct(session.user.id, productId);
  return NextResponse.json({ success: true });
}
