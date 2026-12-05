import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceMerchantService } from "@/services/commerce/merchant.service";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  displayName: z.string().min(2).max(80),
  merchantKind: z.enum(["INDIVIDUAL", "BUSINESS"]).optional(),
  legalName: z.string().max(120).optional(),
  businessCategory: z.string().max(80).optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().max(40).optional(),
  linkExistingVendor: z.boolean().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await commerceMerchantService.getMine(session.user.id);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = registerSchema.parse(await req.json());
    const data = await commerceMerchantService.register(session.user.id, body);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Registration failed" },
      { status: 400 }
    );
  }
}
