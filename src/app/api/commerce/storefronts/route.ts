import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { commerceMerchantService } from "@/services/commerce/merchant.service";

export const dynamic = "force-dynamic";

const upsertSchema = z.object({
  name: z.string().min(2).max(80),
  tagline: z.string().max(160).optional(),
  description: z.string().max(4000).optional(),
  category: z.string().max(80).optional(),
  logoUrl: z.string().max(500).nullable().optional(),
  bannerUrl: z.string().max(500).nullable().optional(),
  slug: z.string().min(2).max(60).optional(),
  contactPrefs: z.record(z.unknown()).optional(),
  policies: z.record(z.unknown()).optional(),
  publish: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = upsertSchema.parse(await req.json());
    // Prefer uploaded media URLs from Celeventic upload controls — reject bare path injection later in COM-2
    const data = await commerceMerchantService.upsertStorefront(session.user.id, body);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 400 }
    );
  }
}
