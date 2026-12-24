import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { listCeleAiTools } from "@/lib/celeai/action-registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({
    success: true,
    data: {
      remoteModelConfigured: false,
      voiceProviderConfigured: false,
      wakeWord: false,
      backgroundListening: false,
      providers: [
        { id: "openai", healthy: false, configured: false, matchingEnabled: false },
        { id: "anthropic", healthy: false, configured: false, matchingEnabled: false },
        { id: "local-deterministic", healthy: true, configured: true, matchingEnabled: false },
      ],
      costPolicy: {
        dailyMaxCalls: 30,
        currency: "GHS",
        liveSpend: false,
      },
      tools: listCeleAiTools(),
    },
  });
}
