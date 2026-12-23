import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/audit";
import { DEFAULT_PRIVACY_CONSENT_PREFERENCES } from "@/lib/ecosystem/identity-contracts";

const updatePrivacySchema = z.object({
  messagingPolicy: z
    .enum(["EVERYONE", "MESSAGE_REQUESTS", "CONNECTIONS_ONLY", "NOBODY"])
    .optional(),
  allowPublicProfileMessage: z.boolean().optional(),
  allowPublicProfilePay: z.boolean().optional(),
  discoverableInSearch: z.boolean().optional(),
  shareOnlinePresence: z.boolean().optional(),
  locationCacheRetentionMinutes: z.number().int().min(0).max(120).optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Please sign in again to continue." }, { status: 401 });
  }

  const setting = await prisma.userEcosystemPrivacySetting.findUnique({
    where: { userId: session.user.id },
  });

  if (!setting) {
    return NextResponse.json({
      userId: session.user.id,
      ...DEFAULT_PRIVACY_CONSENT_PREFERENCES,
      isDefault: true,
    });
  }

  return NextResponse.json({
    userId: setting.userId,
    messagingPolicy: setting.messagingPolicy,
    allowPublicProfileMessage: setting.allowPublicProfileMessage,
    allowPublicProfilePay: setting.allowPublicProfilePay,
    discoverableInSearch: setting.discoverableInSearch,
    shareOnlinePresence: setting.shareOnlinePresence,
    locationCacheRetentionMinutes: setting.locationCacheRetentionMinutes,
    updatedAt: setting.updatedAt.toISOString(),
    isDefault: false,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Please sign in again to continue." }, { status: 401 });
  }

  const rl = await rateLimit(`ecosystem-privacy:${session.user.id}`, 30, 60);
  if (!rl.success) {
    return NextResponse.json(
      { error: "You’ve made several requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Please check the information you’ve entered." }, { status: 400 });
  }

  const parsed = updatePrivacySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check the information you’ve entered." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updated = await prisma.userEcosystemPrivacySetting.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      messagingPolicy: data.messagingPolicy ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.messagingPolicy,
      allowPublicProfileMessage:
        data.allowPublicProfileMessage ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.allowPublicProfileMessage,
      allowPublicProfilePay:
        data.allowPublicProfilePay ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.allowPublicProfilePay,
      discoverableInSearch:
        data.discoverableInSearch ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.discoverableInSearch,
      shareOnlinePresence:
        data.shareOnlinePresence ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.shareOnlinePresence,
      locationCacheRetentionMinutes:
        data.locationCacheRetentionMinutes ?? DEFAULT_PRIVACY_CONSENT_PREFERENCES.locationCacheRetentionMinutes,
    },
    update: data,
  });

  await createAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "UserEcosystemPrivacySetting",
    entityId: updated.id,
    details: { changedKeys: Object.keys(data) },
  });

  return NextResponse.json({
    userId: updated.userId,
    messagingPolicy: updated.messagingPolicy,
    allowPublicProfileMessage: updated.allowPublicProfileMessage,
    allowPublicProfilePay: updated.allowPublicProfilePay,
    discoverableInSearch: updated.discoverableInSearch,
    shareOnlinePresence: updated.shareOnlinePresence,
    locationCacheRetentionMinutes: updated.locationCacheRetentionMinutes,
    updatedAt: updated.updatedAt.toISOString(),
    isDefault: false,
  });
}
