import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import {
  COMMERCIAL_READINESS_REGISTRY,
  summarizeCommercialReadiness,
} from "@/lib/commercial/readiness-registry";
import { parsePaginationFromUrl } from "@/lib/pagination";

export const dynamic = "force-dynamic";

/** Founder commercial readiness. Counts come from the registry. No private messages, templates, or ledger secrets. */
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(req.url);
  const product = url.searchParams.get("product");
  const filtered = COMMERCIAL_READINESS_REGISTRY.filter((row) =>
    product === "CeleMe" || product === "CelePay" || product === "CelePalm"
      ? row.productOwner === product
      : true
  );
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: 20, maxLimit: 50 });
  const total = filtered.length;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const safePage = Math.min(page, pages);
  const start = (safePage - 1) * limit;

  return NextResponse.json({
    success: true,
    data: {
      summaries: summarizeCommercialReadiness(),
      page: safePage,
      limit,
      total,
      pages,
      items: filtered.slice(start, start + limit),
      unrestrictedPrivateMessages: false,
      biometricTemplates: false,
      financialSecrets: false,
      liveMoneyEnabled: false,
    },
  });
}
