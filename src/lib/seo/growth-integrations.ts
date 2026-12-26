/**
 * Server-side growth analytics integration readiness.
 * Never exposes secret values — connection state only.
 */

export type IntegrationConnectionState =
  | "not_configured"
  | "configured"
  | "partial";

export type GrowthIntegrationStatus = {
  id: string;
  label: string;
  envKeys: string[];
  state: IntegrationConnectionState;
  notes: string;
};

function envPresent(...keys: string[]): boolean {
  return keys.every((key) => Boolean(process.env[key]?.trim()));
}

function envAny(...keys: string[]): boolean {
  return keys.some((key) => Boolean(process.env[key]?.trim()));
}

export function getGrowthIntegrationStatuses(): GrowthIntegrationStatus[] {
  const gscKeys = ["GOOGLE_SEARCH_CONSOLE_SITE_URL", "GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT_JSON"];
  const gaKeys = ["NEXT_PUBLIC_GA_MEASUREMENT_ID", "GA_MEASUREMENT_API_SECRET"];
  const bingKeys = ["BING_WEBMASTER_API_KEY", "BING_SITE_VERIFICATION_TOKEN"];
  const merchantKeys = [
    "GOOGLE_MERCHANT_CENTER_ACCOUNT_ID",
    "GOOGLE_MERCHANT_CENTER_FEED_PATH",
    "GOOGLE_MERCHANT_CENTER_SERVICE_ACCOUNT_JSON",
  ];
  const gbpKeys = ["GOOGLE_BUSINESS_PROFILE_LOCATION_ID", "GOOGLE_BUSINESS_PROFILE_API_KEY"];

  return [
    {
      id: "gsc",
      label: "Google Search Console",
      envKeys: gscKeys,
      state: envPresent(...gscKeys) ? "configured" : envAny(...gscKeys) ? "partial" : "not_configured",
      notes: "Search performance and indexing — credentials not present in this environment.",
    },
    {
      id: "ga4",
      label: "Google Analytics 4",
      envKeys: gaKeys,
      state: envPresent("NEXT_PUBLIC_GA_MEASUREMENT_ID")
        ? envAny("GA_MEASUREMENT_API_SECRET")
          ? "configured"
          : "partial"
        : "not_configured",
      notes: "Client measurement ID is public when set; API secret stays server-only.",
    },
    {
      id: "bing",
      label: "Bing Webmaster Tools",
      envKeys: bingKeys,
      state: envPresent(...bingKeys) ? "configured" : envAny(...bingKeys) ? "partial" : "not_configured",
      notes: "Optional supplementary search console.",
    },
    {
      id: "merchant",
      label: "Google Merchant Center (CeleMarket / CeleYou)",
      envKeys: merchantKeys,
      state: envPresent(...merchantKeys) ? "configured" : envAny(...merchantKeys) ? "partial" : "not_configured",
      notes: "Product feed prepared in-repo — not claimed as live until account and feed are verified.",
    },
    {
      id: "gbp",
      label: "Google Business Profile (Accra/Ghana)",
      envKeys: gbpKeys,
      state: envPresent(...gbpKeys) ? "configured" : envAny(...gbpKeys) ? "partial" : "not_configured",
      notes: "Local presence only when verified; no doorway or fake office pages.",
    },
  ];
}

export function merchantCenterPrepared(): {
  feedBuilderImplemented: boolean;
  liveFeedConnected: boolean;
} {
  const live = envPresent(
    "GOOGLE_MERCHANT_CENTER_ACCOUNT_ID",
    "GOOGLE_MERCHANT_CENTER_FEED_PATH",
    "GOOGLE_MERCHANT_CENTER_SERVICE_ACCOUNT_JSON"
  );
  return {
    feedBuilderImplemented: true,
    liveFeedConnected: live,
  };
}