/**
 * Fail-closed feature flags for the Celeventic Unified Ecosystem.
 *
 * CRITICAL INVARIANT: All real-money financial flags (`liveWallet`,
 * `liveInternalTransfers`, `liveExternalRails`, `liveMerchantCollections`)
 * default to `false` and MUST remain disabled until regulatory, licensed
 * partner, security, and PostgreSQL concurrency gates are explicitly signed off.
 */

export type EcosystemFeatureKey =
  | "unifiedNavigation"
  | "celemeBranding"
  | "celemePublicProfileActions"
  | "realtimeSse"
  | "privateMediaVault"
  | "celefindPreview"
  | "sandboxWallet"
  | "sandboxInternalTransfers"
  | "sandboxPaymentQr"
  | "celeBusinessPreview"
  | "celeRewardsPreview"
  | "celePassPreview"
  | "celeaiPreview"
  | "celepalmCameraPreview"
  | "celepalmEnrollmentUi"
  | "celepalmCameraCredentials"
  | "liveWallet"
  | "liveInternalTransfers"
  | "liveExternalRails"
  | "liveMerchantCollections";

export interface EcosystemFeatureDefinition {
  key: EcosystemFeatureKey;
  envVar: string;
  defaultEnabled: boolean;
  /** True when enabling in production requires written regulatory/provider sign-off. */
  regulatedFinancialGate: boolean;
  description: string;
}

export const ECOSYSTEM_FEATURE_DEFINITIONS: Record<
  EcosystemFeatureKey,
  EcosystemFeatureDefinition
> = {
  unifiedNavigation: {
    key: "unifiedNavigation",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "Five-pillar unified mobile navigation (Home | Discover | Scan | Messages | You).",
  },
  celemeBranding: {
    key: "celemeBranding",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEME_BRANDING",
    defaultEnabled: true,
    regulatedFinancialGate: false,
    description: "Display CeleMe as customer-facing messaging brand while preserving internal namespaces.",
  },
  celemePublicProfileActions: {
    key: "celemePublicProfileActions",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEME_PROFILE_ACTIONS",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "Configurable Message / Connect / Send Money action bar on public CeleYou profiles.",
  },
  realtimeSse: {
    key: "realtimeSse",
    envVar: "ECOSYSTEM_REALTIME_SSE_ENABLED",
    defaultEnabled: true,
    regulatedFinancialGate: false,
    description: "Authenticated SSE + Redis Pub/Sub real-time event transport with durable outbox replay.",
  },
  privateMediaVault: {
    key: "privateMediaVault",
    envVar: "ECOSYSTEM_PRIVATE_MEDIA_ENABLED",
    defaultEnabled: true,
    regulatedFinancialGate: false,
    description: "Authenticated private media attachment delivery with short-lived signed access.",
  },
  celefindPreview: {
    key: "celefindPreview",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEFIND_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "CeleFind device and accessory management inside CeleYou. Does not simulate GPS, Bluetooth, or a tracking network.",
  },
  sandboxWallet: {
    key: "sandboxWallet",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "Sandbox-only CeleWallet double-entry ledger testing (no real money).",
  },
  sandboxInternalTransfers: {
    key: "sandboxInternalTransfers",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "Sandbox-only zero-fee internal transfer flows.",
  },
  sandboxPaymentQr: {
    key: "sandboxPaymentQr",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_PAY_QR",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "Sandbox-only namespaced CelePay QR flows.",
  },
  celeBusinessPreview: {
    key: "celeBusinessPreview",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEBUSINESS_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "CeleBusiness merchant accounts and invoice preview.",
  },
  celeRewardsPreview: {
    key: "celeRewardsPreview",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEREWARDS_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "CeleRewards loyalty & rewards contract preview.",
  },
  celePassPreview: {
    key: "celePassPreview",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEPASS_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description: "CelePass tickets and digital membership pass hub.",
  },
  celeaiPreview: {
    key: "celeaiPreview",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description:
      "CelePocket unified intelligence preview. Legacy flag key celeaiPreview and env NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW stay in place. Default off; does not enable live voice, autonomous execution, or paid models.",
  },
  celepalmCameraPreview: {
    key: "celepalmCameraPreview",
    envVar: "NEXT_PUBLIC_CELEPALM_CAMERA_PREVIEW",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description:
      "CelePalm guided camera UX preview (MediaDevices). Does NOT enable biometric matching or enrollment writes.",
  },
  celepalmEnrollmentUi: {
    key: "celepalmEnrollmentUi",
    envVar: "NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description:
      "CelePalm enrollment/consent settings UI. Real biometric template persistence remains separately gated and OFF.",
  },
  celepalmCameraCredentials: {
    key: "celepalmCameraCredentials",
    envVar: "CELEPALM_CAMERA_CREDENTIALS_ENABLED",
    defaultEnabled: false,
    regulatedFinancialGate: false,
    description:
      "Encrypted visible-palm descriptor enrollment (file-backed). Low assurance only — not payment-grade; requires CELEPALM_CREDENTIAL_SECRET in production.",
  },
  liveWallet: {
    key: "liveWallet",
    envVar: "ECOSYSTEM_LIVE_WALLET_ENABLED",
    defaultEnabled: false,
    regulatedFinancialGate: true,
    description: "Live real-money CeleWallet stored-value operations (BLOCKED until BoG & PSP approval).",
  },
  liveInternalTransfers: {
    key: "liveInternalTransfers",
    envVar: "ECOSYSTEM_LIVE_INTERNAL_TRANSFERS_ENABLED",
    defaultEnabled: false,
    regulatedFinancialGate: true,
    description: "Live real-money internal P2P transfers (BLOCKED until regulatory approval).",
  },
  liveExternalRails: {
    key: "liveExternalRails",
    envVar: "ECOSYSTEM_LIVE_EXTERNAL_RAILS_ENABLED",
    defaultEnabled: false,
    regulatedFinancialGate: true,
    description: "Live real-money MoMo/bank wallet deposits & disbursements (BLOCKED until provider contract).",
  },
  liveMerchantCollections: {
    key: "liveMerchantCollections",
    envVar: "ECOSYSTEM_LIVE_MERCHANT_COLLECTIONS_ENABLED",
    defaultEnabled: false,
    regulatedFinancialGate: true,
    description: "Live real-money CelePay merchant QR collections (BLOCKED until regulatory approval).",
  },
};

function parseBooleanEnv(raw: string | undefined): boolean | null {
  if (raw === undefined) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return null;
}

export function isEcosystemFeatureEnabled(
  key: EcosystemFeatureKey,
  env: Record<string, string | undefined> = process.env
): boolean {
  const def = ECOSYSTEM_FEATURE_DEFINITIONS[key];
  // Hard safety rule: regulated live financial gates cannot be flipped on by client-only NEXT_PUBLIC env vars
  // and also require explicit ECOSYSTEM_REGULATORY_LIVE_CLEARANCE=APPROVED.
  if (def.regulatedFinancialGate) {
    if (env.ECOSYSTEM_REGULATORY_LIVE_CLEARANCE !== "APPROVED") {
      return false;
    }
  }

  // Unified consumer shell: safe testing without baking production ON.
  // Priority: NEXT_PUBLIC_* → runtime ECOSYSTEM_UNIFIED_NAV → development default ON → otherwise default.
  if (key === "unifiedNavigation") {
    const publicParsed = parseBooleanEnv(env[def.envVar]);
    if (publicParsed !== null) return publicParsed;
    const runtimeParsed = parseBooleanEnv(env.ECOSYSTEM_UNIFIED_NAV);
    if (runtimeParsed !== null) return runtimeParsed;
    if ((env.NODE_ENV ?? process.env.NODE_ENV) === "development") return true;
    return def.defaultEnabled;
  }

  const parsed = parseBooleanEnv(env[def.envVar]);
  return parsed ?? def.defaultEnabled;
}

/** Consumer shell Home · Discover · Scan · Messages · You */
export function isUnifiedConsumerShellEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return isEcosystemFeatureEnabled("unifiedNavigation", env);
}

export function getEcosystemFeatureSnapshot(
  env: Record<string, string | undefined> = process.env
): Record<EcosystemFeatureKey, boolean> {
  const out = {} as Record<EcosystemFeatureKey, boolean>;
  for (const key of Object.keys(ECOSYSTEM_FEATURE_DEFINITIONS) as EcosystemFeatureKey[]) {
    out[key] = isEcosystemFeatureEnabled(key, env);
  }
  return out;
}
