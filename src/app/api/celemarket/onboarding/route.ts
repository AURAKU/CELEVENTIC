import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { onboardCeleMarketBusiness } from "@/services/celemarket/workspace.service";
import { CELEMARKET_BUSINESS_TYPES } from "@/lib/ecosystem/celemarket-identity";

export const dynamic = "force-dynamic";

const schema = z.object({
  displayName: z.string().min(2).max(80),
  businessType: z.enum(CELEMARKET_BUSINESS_TYPES),
  merchantKind: z.enum(["INDIVIDUAL", "BUSINESS"]).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = schema.parse(await req.json());
    const data = await onboardCeleMarketBusiness(session.user.id, body);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Onboarding failed" },
      { status: 400 }
    );
  }
}
