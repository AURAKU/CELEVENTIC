import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { audit, createRfq } from "@/lib/celemarket/domain";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rfqs = await withCeleMarketStore((store) =>
    store.read().rfqs.filter((row) => row.buyerUserId === session.user.id)
  );
  return NextResponse.json({ success: true, data: rfqs, paymentTaken: false });
}

const schema = z.object({
  title: z.string().min(2).max(160),
  quantity: z.number().int().min(1),
  productId: z.string().max(80).optional(),
  merchantId: z.string().max(80).optional(),
  targetPriceMinor: z.number().int().min(0).optional(),
  notes: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = schema.parse(await req.json());
    let moq = 1;
    if (body.productId) {
      const variant = await prisma.commerceProductVariant.findFirst({
        where: { productId: body.productId, isActive: true },
        select: { moq: true },
      });
      moq = variant?.moq ?? 1;
    }
    const rfq = await withCeleMarketStore((store) => {
      const data = store.read();
      const created = createRfq(data, {
        buyerUserId: session.user.id,
        merchantId: body.merchantId ?? null,
        productId: body.productId ?? null,
        title: body.title,
        quantity: body.quantity,
        moq,
        targetPriceMinor: body.targetPriceMinor ?? null,
        currency: "GHS",
        notes: body.notes ?? "",
      });
      audit(data, session.user.id, "wholesale.rfq.create", created.id);
      store.write(data);
      return created;
    });
    return NextResponse.json({
      success: true,
      data: rfq,
      paymentTaken: false,
      note: "An RFQ does not charge the buyer. Payment stays closed until a quoted order is accepted on an authorized rail.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "RFQ failed" },
      { status: 400 }
    );
  }
}
