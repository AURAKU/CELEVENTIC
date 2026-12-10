import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celepocketApiProduct } from "@/lib/ecosystem/celepocket-identity";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  assistantName: z.string().min(2).max(40).optional(),
  voicePreference: z.enum(["warm", "calm", "bright", "neutral"]).optional(),
  voiceGender: z.enum(["female", "male", "neutral"]).optional(),
  language: z.string().min(2).max(10).optional(),
  personality: z.enum(["helpful", "concise", "friendly", "professional"]).optional(),
  workingHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  workingHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  timezone: z.string().min(2).max(64).optional(),
  permissionsJson: z.record(z.unknown()).optional(),
  privacyJson: z.record(z.unknown()).optional(),
  trustJson: z.record(z.unknown()).optional(),
  completeOnboarding: z.boolean().optional(),
});

function gate() {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      {
        error: "CelePocket preview is not enabled for this environment",
        product: celepocketApiProduct("en"),
      },
      { status: 403 }
    );
  }
  return null;
}

function parseJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    return JSON.parse(raw || "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

function serializeProfile(profile: {
  id: string;
  userId: string;
  assistantName: string;
  voicePreference: string;
  language: string;
  personality: string;
  permissionsJson: string;
  privacyJson: string;
  onboardingCompletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  const permissionsJson = parseJson(profile.permissionsJson);
  const privacyJson = parseJson(profile.privacyJson);
  const trustJson =
    (permissionsJson.trustCentre as Record<string, unknown> | undefined) ??
    (privacyJson.trustCentre as Record<string, unknown> | undefined) ??
    {};
  const schedule =
    (permissionsJson.schedule as Record<string, unknown> | undefined) ?? {};

  return {
    id: profile.id,
    userId: profile.userId,
    assistantName: profile.assistantName,
    voicePreference: profile.voicePreference,
    voiceGender: (permissionsJson.voiceGender as string) || "female",
    language: profile.language,
    personality: profile.personality,
    workingHoursStart: (schedule.workingHoursStart as string) || "09:00",
    workingHoursEnd: (schedule.workingHoursEnd as string) || "18:00",
    quietHoursStart: (schedule.quietHoursStart as string | null) ?? "22:00",
    quietHoursEnd: (schedule.quietHoursEnd as string | null) ?? "07:00",
    timezone: (schedule.timezone as string) || "Africa/Accra",
    permissionsJson,
    privacyJson,
    trustJson,
    onboardingCompletedAt: profile.onboardingCompletedAt?.toISOString() ?? null,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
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
    product: celepocketApiProduct(profile?.language),
    data: profile ? serializeProfile(profile) : null,
  });
}

export async function PUT(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = patchSchema.parse(await req.json());
    const existing = await prisma.celePocketAssistantProfile.findUnique({
      where: { userId: session.user.id },
    });
    const prevPerms = parseJson(existing?.permissionsJson);
    const prevPrivacy = parseJson(existing?.privacyJson);
    const prevSchedule =
      (prevPerms.schedule as Record<string, unknown> | undefined) ?? {};

    const nextSchedule = {
      ...prevSchedule,
      ...(body.workingHoursStart ? { workingHoursStart: body.workingHoursStart } : {}),
      ...(body.workingHoursEnd ? { workingHoursEnd: body.workingHoursEnd } : {}),
      ...(body.quietHoursStart !== undefined ? { quietHoursStart: body.quietHoursStart } : {}),
      ...(body.quietHoursEnd !== undefined ? { quietHoursEnd: body.quietHoursEnd } : {}),
      ...(body.timezone ? { timezone: body.timezone } : {}),
    };

    const nextPerms = {
      ...prevPerms,
      ...(body.permissionsJson ?? {}),
      ...(body.voiceGender ? { voiceGender: body.voiceGender } : {}),
      schedule: nextSchedule,
      toolsRequireApproval: true,
      trustCentre: {
        ...((prevPerms.trustCentre as Record<string, unknown>) ?? {}),
        ...(body.trustJson ?? {}),
        lastReviewedAt: new Date().toISOString(),
      },
    };

    const nextPrivacy = {
      ...prevPrivacy,
      ...(body.privacyJson ?? {}),
    };

    const profile = await prisma.celePocketAssistantProfile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        assistantName: body.assistantName ?? "CelePocket",
        voicePreference: body.voicePreference ?? "warm",
        language: body.language ?? "en",
        personality: body.personality ?? "helpful",
        permissionsJson: JSON.stringify(nextPerms),
        privacyJson: JSON.stringify(nextPrivacy),
        onboardingCompletedAt: body.completeOnboarding ? new Date() : null,
      },
      update: {
        ...(body.assistantName ? { assistantName: body.assistantName } : {}),
        ...(body.voicePreference ? { voicePreference: body.voicePreference } : {}),
        ...(body.language ? { language: body.language } : {}),
        ...(body.personality ? { personality: body.personality } : {}),
        permissionsJson: JSON.stringify(nextPerms),
        privacyJson: JSON.stringify(nextPrivacy),
        ...(body.completeOnboarding ? { onboardingCompletedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      product: celepocketApiProduct(profile.language),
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
