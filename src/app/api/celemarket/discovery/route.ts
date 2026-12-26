import { NextResponse } from "next/server";
import { searchCeleMarketDiscovery } from "@/services/celemarket/discovery.service";
import { CELEMARKET_DISCOVERY_MODES, type CeleMarketDiscoveryMode } from "@/lib/ecosystem/celemarket-identity";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const modeParam = url.searchParams.get("mode") || "ALL";
  const mode =
    modeParam === "ALL" || (CELEMARKET_DISCOVERY_MODES as readonly string[]).includes(modeParam)
      ? (modeParam as CeleMarketDiscoveryMode | "ALL")
      : "ALL";
  const data = await searchCeleMarketDiscovery({
    mode,
    q: url.searchParams.get("q") || undefined,
    category: url.searchParams.get("category") || undefined,
    city: url.searchParams.get("city") || undefined,
    page: Number(url.searchParams.get("page") || "1"),
  });
  return NextResponse.json({ success: true, data });
}
