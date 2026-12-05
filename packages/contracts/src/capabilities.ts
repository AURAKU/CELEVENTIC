/** Device capability interfaces — classify before claiming support. */

export type CapabilityStatus =
  | "verified"
  | "unsupported"
  | "unverified"
  | "unavailable";

export type QrPayloadKind =
  | "event_ticket"
  | "invitation"
  | "digital_business_card"
  | "personal_payment_request"
  | "merchant_payment_request"
  | "accessory_recovery"
  | "connection_request"
  | "unknown";

export interface DecodedQrPayload {
  kind: QrPayloadKind;
  raw: string;
  /** When kind is financial — never auto-debit; require explicit confirm + PIN */
  requiresExplicitConfirmation: boolean;
}

export interface QrScannerCapability {
  status: CapabilityStatus;
  scan(): Promise<DecodedQrPayload>;
}

export interface NfcCapability {
  status: CapabilityStatus;
  /** Read/tag presentment only — possession is not debit authority */
  read(): Promise<{ raw: string }>;
}

export interface BleCapability {
  status: CapabilityStatus;
  /** CeleFind accessories only — no fabricated GPS/tracking claims */
  listNearby?(timeoutMs: number): Promise<Array<{ id: string; name?: string }>>;
}

export interface PushCapability {
  status: CapabilityStatus;
  registerDeviceToken(): Promise<string | null>;
}

export interface SecureStorageCapability {
  status: CapabilityStatus;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

export interface BiometricCapability {
  status: CapabilityStatus;
  authenticate(reason: string): Promise<boolean>;
}

export interface OfflinePolicy {
  /** Show last-known balance with stale label when offline */
  staleBalanceAllowed: true;
  /** Queue non-financial drafts; financial posts require online + idempotency */
  financialRequiresOnline: true;
}

export const DEFAULT_OFFLINE_POLICY: OfflinePolicy = {
  staleBalanceAllowed: true,
  financialRequiresOnline: true,
};