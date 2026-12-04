import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ECOSYSTEM_PRODUCTS } from "@/lib/ecosystem/brand-registry";
import { getEcosystemFeatureSnapshot } from "@/lib/ecosystem/feature-flags";
import { DEFAULT_PRIVACY_CONSENT_PREFERENCES } from "@/lib/ecosystem/identity-contracts";
import { buildPassiveNtag213Manifest } from "@/lib/ecosystem/device-capabilities";
import { QR_NAMESPACE_POLICIES } from "@/lib/ecosystem/qr-namespaces";
import type { IntelligentHomeSummary } from "@/lib/ecosystem/intelligent-home";
import { EcosystemHubClient } from "./ecosystem-hub-client";

export const dynamic = "force-dynamic";

export default async function EcosystemHubPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard/ecosystem");
  }

  const userId = session.user.id;
  const featureSnapshot = getEcosystemFeatureSnapshot();
  let privacyRecord: {
    messagingPolicy: string;
    allowPublicProfileMessage: boolean;
    allowPublicProfilePay: boolean;
    discoverableInSearch: boolean;
    locationCacheRetentionMinutes: number;
  } | null = null;

  try {
    if ("userEcosystemPrivacySetting" in prisma && prisma.userEcosystemPrivacySetting) {
      privacyRecord = await prisma.userEcosystemPrivacySetting.findUnique({
        where: { userId },
      });
    }
  } catch {
    privacyRecord = null;
  }

  // Bounded, real server queries for Intelligent Home Foundation (zero fabricated data)
  const [upcomingEventsRaw, invitationCount, ticketOrderCount, unreadMessages, primaryCardRaw, accessoriesRaw] =
    await Promise.all([
      prisma.event
        .findMany({
          where: { organizerId: userId, status: { not: "CANCELLED" } },
          orderBy: { startDate: "asc" },
          take: 5,
          select: { id: true, title: true, startDate: true, status: true },
        })
        .catch(() => []),
      prisma.invitation
        .count({ where: { event: { organizerId: userId } } })
        .catch(() => 0),
      prisma.ticketOrder
        .count({ where: { buyerId: userId } })
        .catch(() => 0),
      prisma.userMessage
        .count({ where: { receiverId: userId, isRead: false } })
        .catch(() => null),
      prisma.digitalBusinessCard
        .findFirst({
          where: { userId, deletedAt: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, slug: true, displayName: true },
        })
        .catch(() => null),
      prisma.physicalCard
        .findMany({
          where: { customerUserId: userId },
          take: 10,
          orderBy: { createdAt: "desc" },
          select: { id: true, serialNumber: true, productClass: true, lifecycleStatus: true },
        })
        .catch(() => []),
    ]);

  const homeSummary: IntelligentHomeSummary = {
    firstName: (session.user.name ?? "Member").trim().split(/\s+/)[0] || "Member",
    upcomingEvents: upcomingEventsRaw.map((e) => ({
      id: e.id,
      title: e.title,
      startDate: e.startDate ? e.startDate.toISOString() : null,
      status: e.status,
    })),
    invitationCount,
    ticketOrderCount,
    unreadMessageCount: unreadMessages,
    primaryCard: primaryCardRaw
      ? {
          id: primaryCardRaw.id,
          slug: primaryCardRaw.slug,
          displayName: primaryCardRaw.displayName,
          publicUrl: `/u/${primaryCardRaw.slug}`,
        }
      : null,
    registeredAccessories: accessoriesRaw,
  };

  const initialPrivacy = privacyRecord
    ? {
        messagingPolicy: privacyRecord.messagingPolicy as
          | "EVERYONE"
          | "MESSAGE_REQUESTS"
          | "CONNECTIONS_ONLY"
          | "NOBODY",
        allowPublicProfileMessage: privacyRecord.allowPublicProfileMessage,
        allowPublicProfilePay: privacyRecord.allowPublicProfilePay,
        discoverableInSearch: privacyRecord.discoverableInSearch,
        locationCacheRetentionMinutes: privacyRecord.locationCacheRetentionMinutes,
      }
    : DEFAULT_PRIVACY_CONSENT_PREFERENCES;

  const passiveCardManifest = buildPassiveNtag213Manifest("CELEYOU_CARD", true);

  return (
    <EcosystemHubClient
      user={{
        id: userId,
        name: session.user.name ?? "Celeventic Member",
        email: session.user.email ?? null,
        role: session.user.role,
      }}
      homeSummary={homeSummary}
      products={ECOSYSTEM_PRODUCTS}
      featureFlags={featureSnapshot}
      initialPrivacy={initialPrivacy}
      qrPolicies={Object.values(QR_NAMESPACE_POLICIES)}
      passiveCardManifest={passiveCardManifest}
    />
  );
}
