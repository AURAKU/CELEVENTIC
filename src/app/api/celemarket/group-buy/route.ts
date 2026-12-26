import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { canChargeGroupBuy, evaluateGroupBuy, pledgeGroupBuy } from "@/lib/celemarket/domain";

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

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = pledgeSchema.parse(await req.json());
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
      { error: error instanceof Error ? error.message : "Pledge failed" },
      { status: 400 }
    );
  }
}
