import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { audit, canChargeGroupBuy, createGroupBuy, evaluateGroupBuy, pledgeGroupBuy } from "@/lib/celemarket/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const campaigns = await withCeleMarketStore((store) => {
    const data = store.read();
    data.campaigns = data.campaigns.map((row) => evaluateGroupBuy(row));
    store.write(data);
    return data.campaigns.map((row) => ({
      ...row,
      chargeAllowed: canChargeGroupBuy(row),
      paymentTaken: false,
    }));
  });
  return NextResponse.json({
    success: true,
    data: campaigns,
    paymentTaken: false,
    note: "Group-buy payment stays closed until threshold, deadline, and verified price are all met.",
  });
}

const pledgeSchema = z.object({
  campaignId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
});

const createSchema = z.object({
  action: z.literal("create"),
  title: z.string().min(2).max(160),
  thresholdQty: z.number().int().min(2).max(100_000),
  unitPriceMinor: z.number().int().min(0),
  deadlineAt: z.string().min(1),
  productId: z.string().max(80).optional(),
  merchantId: z.string().max(80).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const raw = await req.json();
    if (raw && typeof raw === "object" && (raw as { action?: string }).action === "create") {
      const body = createSchema.parse(raw);
      const campaign = await withCeleMarketStore((store) => {
        const data = store.read();
        const created = createGroupBuy(data, {
          merchantId: body.merchantId ?? null,
          title: body.title,
          productId: body.productId ?? null,
          unitPriceMinor: body.unitPriceMinor,
          thresholdQty: body.thresholdQty,
          deadlineAt: body.deadlineAt,
        });
        audit(data, session.user.id, "group_buy.create", created.id);
        store.write(data);
        return created;
      });
      return NextResponse.json({
        success: true,
        data: campaign,
        paymentTaken: false,
        chargeAllowed: false,
        note: "Group-buy payment stays closed until threshold, deadline, and verified price are all met.",
      });
    }
    const body = pledgeSchema.parse(raw);
    const campaign = await withCeleMarketStore((store) => {
      const data = store.read();
      const next = pledgeGroupBuy(data, body.campaignId, session.user.id, body.quantity);
      store.write(data);
      return next;
    });
    return NextResponse.json({
      success: true,
      data: campaign,
      paymentTaken: false,
      chargeAllowed: canChargeGroupBuy(campaign),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Group buy failed" },
      { status: 400 }
    );
  }
}
