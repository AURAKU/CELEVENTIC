/** CeleID — one customer identity across web, mobile, Connect, admin. */

export type CeleId = string;

export interface DeviceRegistration {
  deviceId: string;
  platform: "ios" | "android";
  appVersion: string;
  pushToken?: string | null;
  registeredAtIso: string;
  revokedAtIso?: string | null;
}

export interface SessionTokens {
  /** Short-lived API access token — store in Keychain/Keystore only */
  accessToken: string;
  accessExpiresAtIso: string;
  /** Refresh token — Keychain/Keystore only; never AsyncStorage */
  refreshToken: string;
}

export interface BiometricPolicy {
  /** Local unlock of refresh/access material only */
  allowsLocalUnlock: boolean;
  /** Must remain false — server PIN + bound tokens authorize money */
  bypassesServerPaymentAuthorization: false;
}

export const BIOMETRIC_POLICY: BiometricPolicy = {
  allowsLocalUnlock: true,
  bypassesServerPaymentAuthorization: false,
};