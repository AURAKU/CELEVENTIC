import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getCeleMeVoiceConfig } from "@/lib/celeme/voice-config";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const config = await getCeleMeVoiceConfig();
  return NextResponse.json({
    success: true,
    data: {
      enabled: config.enabled,
      maxDurationSeconds: config.maxDurationSeconds,
      maxBytes: config.maxBytes,
      allowedMimeTypes: config.allowedMimeTypes,
      transcriptionEnabled: false,
      translationEnabled: false,
      retentionDays: config.retentionDays,
    },
  });
}
