import { prisma } from "@/lib/prisma";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { DEFAULT_PRIVACY_CONSENT_PREFERENCES } from "@/lib/ecosystem/identity-contracts";
import type { CeleYouPublicProfileActions } from "@/components/digital-business-card/digital-card-public-view";

/**
 * Resolves safe, privacy-respecting public profile action availability for a
 * CeleYou card owner without ever returning confidential identity, messaging,
 * financial, or device location fields.
 */
export async function resolvePublicProfileActionsForUser(
  ownerUserId: string
): Promise<CeleYouPublicProfileActions> {
  let allowPublicProfileMessage = DEFAULT_PRIVACY_CONSENT_PREFERENCES.allowPublicProfileMessage;
  let allowPublicProfilePay = DEFAULT_PRIVACY_CONSENT_PREFERENCES.allowPublicProfilePay;
  let messagingPolicy: string = DEFAULT_PRIVACY_CONSENT_PREFERENCES.messagingPolicy;

  try {
    if ("userEcosystemPrivacySetting" in prisma && prisma.userEcosystemPrivacySetting) {
      const setting = await prisma.userEcosystemPrivacySetting.findUnique({
        where: { userId: ownerUserId },
      });
      if (setting) {
        allowPublicProfileMessage = setting.allowPublicProfileMessage;
        allowPublicProfilePay = setting.allowPublicProfilePay;
        messagingPolicy = setting.messagingPolicy;
      }
    }
  } catch {
    // Graceful fallback to safe defaults if migration not yet applied in local dev process
  }

  const celeMeEnabled =
    isEcosystemFeatureEnabled("celemeBranding") &&
    allowPublicProfileMessage &&
    messagingPolicy !== "NOBODY";

  // Financial actions remain strictly feature-gated & regulatory-cleared
  const sendMoneyEnabled =
    isEcosystemFeatureEnabled("liveInternalTransfers") && allowPublicProfilePay;

  return {
    allowCeleMeMessage: celeMeEnabled,
    allowSendMoney: sendMoneyEnabled,
  };
}
