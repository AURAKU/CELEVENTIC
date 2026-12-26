import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { readCeleMarketWorkspace } from "@/services/celemarket/workspace.service";
import { searchCeleMarketDiscovery } from "@/services/celemarket/discovery.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  const url = new URL(req.url);
  const q = url.searchParams.get("q") || undefined;
  const discovery = await searchCeleMarketDiscovery({ q, mode: "ALL", page: 1 });
  if (!session?.user?.id) {
    return NextResponse.json({
      success: true,
      data: {
        role: "guest",
        recommendations: discovery.items.slice(0, 6),
        remoteModelRan: false,
        privateThreadsUploaded: false,
      },
    });
  }
  const workspace = await readCeleMarketWorkspace(session.user.id);
  return NextResponse.json({
    success: true,
    data: {
      role: workspace.active ? "merchant" : "customer",
      recommendations: discovery.items.slice(0, 6),
      lowStock: workspace.lowStock,
      bookings: workspace.bookings,
      productCount: workspace.productCount,
      remoteModelRan: false,
      privateThreadsUploaded: false,
      financialActionsNeedConfirmation: true,
    },
  });
}
