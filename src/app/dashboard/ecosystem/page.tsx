import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ECOSYSTEM_PRODUCTS } from "@/lib/ecosystem/brand-registry";
import { getEcosystemFeatureSnapshot } from "@/lib/ecosystem/feature-flags";
import { DEFAULT_PRIVACY_CONSENT_PREFERENCES } from "@/lib/ecosystem/identity-contracts";
import { buildPassiveNtag213Manifest } from "@/lib/ecosystem/device-capabilities";
import { QR_NAMESPACE_POLICIES } from "@/lib/ecosystem/qr-namespaces";
import { loadIntelligentHomeSummary } from "@/lib/ecosystem/load-intelligent-home";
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
    shareOnlinePresence: boolean;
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

  const homeSummary = await loadIntelligentHomeSummary(userId, session.user.name);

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
        shareOnlinePresence: privacyRecord.shareOnlinePresence ?? false,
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
