import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getCeleMeCallingRegistry } from "@/lib/celeme/call-capability";
import {
  getCeleMeVoiceConfig,
  saveCeleMeVoiceConfig,
} from "@/lib/celeme/voice-config";

async function getCeleMeVoiceStorageUsage() {
  const usage = await prisma.privateMediaAsset.aggregate({
    where: {
      domain: "messaging",
      deletedAt: null,
      mimeType: { startsWith: "audio/" },
    },
    _count: { _all: true },
    _sum: { sizeBytes: true },
  });
  return {
    assetCount: usage._count._all,
    totalBytes: usage._sum.sizeBytes ?? 0,
  };
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const voice = await getCeleMeVoiceConfig();
  const storage = await getCeleMeVoiceStorageUsage();
  return NextResponse.json({
    success: true,
    data: {
      calling: getCeleMeCallingRegistry(),
      voice,
      storage,
      unrestrictedPrivateMessages: false,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  if (
    "calling" in body ||
    "CELEME_CALLS_ENABLED" in body ||
    "callingEnabled" in body ||
    "CELEME_CALLS_FOUNDER_ACTIVATION" in body ||
    "founderActivation" in body
  ) {
    return NextResponse.json(
      {
        error: "Calling remains deferred. An administrator cannot activate calling with a toggle.",
        classification: "DEFERRED — NOT AVAILABLE TO CUSTOMERS",
      },
      { status: 403 }
    );
  }

  try {
    const voice = await saveCeleMeVoiceConfig(body.voice ?? body);
    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "celeme_voice_config",
      entityId: "celeme.voice.config",
      details: {
        enabled: voice.enabled,
        maxDurationSeconds: voice.maxDurationSeconds,
        maxBytes: voice.maxBytes,
        allowedMimeTypes: voice.allowedMimeTypes,
        retentionDays: voice.retentionDays,
        transcriptionEnabled: false,
        translationEnabled: false,
      },
    });
    const storage = await getCeleMeVoiceStorageUsage();
    return NextResponse.json({
      success: true,
      data: { voice, storage, calling: getCeleMeCallingRegistry() },
    });
  } catch {
    return NextResponse.json({ error: "Voice-message settings failed validation." }, { status: 400 });
  }
}
