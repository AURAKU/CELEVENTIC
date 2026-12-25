/**
 * Unified integration health labels for Admin → Integrations.
 * Admin enable/disable is authoritative. Environment credentials are a
 * fallback only while the provider is enabled.
 */

export type IntegrationOperationalStatus =
  | "operational"
  | "configured_via_env"
  | "configured_disabled"
  | "enabled_missing_credentials"
  | "not_configured";

export interface IntegrationStatusInput {
  isEnabled: boolean;
  hasSecret: boolean;
  hasEnvFallback: boolean;
}

export function deriveIntegrationOperationalStatus(
  row: IntegrationStatusInput
): IntegrationOperationalStatus {
  const credsPresent = row.hasSecret || row.hasEnvFallback;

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
    case "configured_via_env":
      return "success";
    case "configured_disabled":
      return "secondary";
    case "enabled_missing_credentials":
      return "warning";
    case "not_configured":
    default:
      return "outline";
  }
}
