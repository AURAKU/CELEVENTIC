/**
 * CeleYou account verification via authorized CelePalm credentials.
 * Confirms signed-in identity only — never exposes NFC/QR public profile biometrics.
 */

import { matchVisiblePalmDescriptor } from "@/lib/celepalm/camera-matcher";
import type { VisiblePalmDescriptor } from "@/lib/celepalm/camera-descriptor";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import {
  getCelePalmPalmRoleStore,
  getOrCreatePalmRole,
} from "@/lib/celepalm/palm-management-store";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";

export async function verifyCeleYouAccountWithPalm(input: {
  userId: string;
  probe: VisiblePalmDescriptor;
}): Promise<{
  accountVerified: boolean;
  authorizesPayments: false;
  publicProfileExposed: false;
  nfcQrUnchanged: true;
  assurance: string | null;
  reason: string;
}> {
  const closed = (reason: string) => ({
    accountVerified: false,
    authorizesPayments: false as const,
    publicProfileExposed: false as const,
    nfcQrUnchanged: true as const,
    assurance: null,
    reason,
  });

  if (!findActiveConsent(getCelePalmConsentStore(), input.userId)) {
    return closed("CONSENT_REQUIRED");
  }
  const roles = getOrCreatePalmRole(getCelePalmPalmRoleStore(), input.userId);
  if (!roles.permissions.accountVerification) return closed("PERMISSION_DISABLED");
  if (input.probe.palmSide === "LEFT" && roles.disabledSides.left) return closed("PALM_DISABLED");
  if (input.probe.palmSide === "RIGHT" && roles.disabledSides.right) return closed("PALM_DISABLED");

  const match = matchVisiblePalmDescriptor({ userId: input.userId, probe: input.probe });
  await recordCelePalmSecurityActivity({
    userId: input.userId,
    kind: match.matched ? "ACCOUNT_VERIFY_OK" : "ACCOUNT_VERIFY_FAIL",
    detail: input.probe.palmSide,
    notify: false,
  });

  if (!match.matched) return closed(match.reason);
  return {
    accountVerified: true,
    authorizesPayments: false,
    publicProfileExposed: false,
    nfcQrUnchanged: true,
    assurance: match.assurance,
    reason: "ACCOUNT_VERIFIED_LOW_ASSURANCE",
  };
}