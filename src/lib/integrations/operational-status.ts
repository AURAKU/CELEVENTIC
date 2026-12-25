/**
 * Unified integration health labels for Admin → Integrations.
 * Admin enable/disable is authoritative. Environment credentials are a
 * fallback only while the provider is enabled.
 */

export type IntegrationOperationalStatus =
  | "operational"
  | "live_checkout_ready"
  | "configured_live_blocked"
  | "configured_via_env"
  | "configured_disabled"
  | "enabled_missing_credentials"
  | "not_configured";

export interface IntegrationStatusInput {
  isEnabled: boolean;
  hasSecret: boolean;
  hasEnvFallback: boolean;
  checkout?: {
    availableForCheckout: boolean;
    liveTransactionsAuthorized: boolean;
    credentialsSaved: boolean;
    enabled: boolean;
  } | null;
}

export function deriveIntegrationOperationalStatus(
  row: IntegrationStatusInput
): IntegrationOperationalStatus {
  const credsPresent = row.hasSecret || row.hasEnvFallback;

  if (row.checkout) {
    if (row.checkout.availableForCheckout) return "live_checkout_ready";
    if (row.checkout.enabled && row.checkout.credentialsSaved) return "configured_live_blocked";
  }

  if (row.isEnabled && credsPresent) {
    return row.hasSecret ? "operational" : "configured_via_env";
  }
  if (row.isEnabled && !credsPresent) {
    return "enabled_missing_credentials";
  }
  if (!row.isEnabled && credsPresent) {
    return "configured_disabled";
  }
  return "not_configured";
}

export function integrationOperationalLabelKey(status: IntegrationOperationalStatus): string {
  switch (status) {
    case "operational":
      return "admin.integrations_status_operational";
    case "live_checkout_ready":
      return "admin.integrations_status_live_checkout_ready";
    case "configured_live_blocked":
      return "admin.integrations_status_configured_live_blocked";
    case "configured_via_env":
      return "admin.integrations_status_configured_via_env";
    case "configured_disabled":
      return "admin.integrations_status_configured_disabled";
    case "enabled_missing_credentials":
      return "admin.integrations_status_enabled_missing_credentials";
    case "not_configured":
    default:
      return "admin.integrations_status_not_configured";
  }
}

export function integrationOperationalLabel(status: IntegrationOperationalStatus): string {
  switch (status) {
    case "operational":
      return "Configured";
    case "live_checkout_ready":
      return "Live checkout ready";
    case "configured_live_blocked":
      return "Configured — live checkout blocked on this host";
    case "configured_via_env":
      return "Configured via environment";
    case "configured_disabled":
      return "Credentials stored (disabled)";
    case "enabled_missing_credentials":
      return "Enabled — missing credentials";
    case "not_configured":
    default:
      return "Not configured";
  }
}

export function integrationOperationalTone(
  status: IntegrationOperationalStatus
): "success" | "warning" | "destructive" | "outline" | "secondary" {
  switch (status) {
    case "operational":
    case "live_checkout_ready":
    case "configured_via_env":
      return "success";
    case "configured_live_blocked":
    case "configured_disabled":
      return "secondary";
    case "enabled_missing_credentials":
      return "warning";
    case "not_configured":
    default:
      return "outline";
  }
}
