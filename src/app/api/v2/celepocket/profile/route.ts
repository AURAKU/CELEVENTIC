import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  assistantName: z.string().min(2).max(40).optional(),
  voicePreference: z.enum(["warm", "calm", "bright", "neutral"]).optional(),
  language: z.string().min(2).max(10).optional(),
  personality: z.enum(["helpful", "concise", "friendly", "professional"]).optional(),
  permissionsJson: z.record(z.unknown()).optional(),
  privacyJson: z.record(z.unknown()).optional(),
  completeOnboarding: z.boolean().optional(),
});

function gate() {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      { error: "CelePocket preview is not enabled for this environment" },
      { status: 403 }
    );
  }
  return null;
}

export async function GET() {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = await prisma.celePocketAssistantProfile.findUnique({
    where: { userId: session.user.id },
  });
  return NextResponse.json({
    success: true,
    data: profile
      ? {
          ...profile,
          permissionsJson: JSON.parse(profile.permissionsJson || "{}"),
          privacyJson: JSON.parse(profile.privacyJson || "{}"),
          onboardingCompletedAt: profile.onboardingCompletedAt?.toISOString() ?? null,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        }
      : null,
  });
}

export async function PUT(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = patchSchema.parse(await req.json());
    const profile = await prisma.celePocketAssistantProfile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        assistantName: body.assistantName ?? "CelePocket",
        voicePreference: body.voicePreference ?? "warm",
        language: body.language ?? "en",
        personality: body.personality ?? "helpful",
        permissionsJson: JSON.stringify(body.permissionsJson ?? {}),
        privacyJson: JSON.stringify(body.privacyJson ?? {}),
        onboardingCompletedAt: body.completeOnboarding ? new Date() : null,
      },
      update: {
        ...(body.assistantName ? { assistantName: body.assistantName } : {}),
        ...(body.voicePreference ? { voicePreference: body.voicePreference } : {}),
        ...(body.language ? { language: body.language } : {}),
        ...(body.personality ? { personality: body.personality } : {}),
        ...(body.permissionsJson ? { permissionsJson: JSON.stringify(body.permissionsJson) } : {}),
        ...(body.privacyJson ? { privacyJson: JSON.stringify(body.privacyJson) } : {}),
        ...(body.completeOnboarding ? { onboardingCompletedAt: new Date() } : {}),
      },
    });
    return NextResponse.json({
      success: true,
      data: {
        id: profile.id,
        assistantName: profile.assistantName,
        onboardingCompletedAt: profile.onboardingCompletedAt?.toISOString() ?? null,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Save failed" }, { status: 400 });
  }
}
