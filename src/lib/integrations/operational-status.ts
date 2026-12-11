/**
 * Unified integration health labels for Admin → Integrations.
 * Distinguishes DB toggle state from environment-based credentials so
 * operators are never told to re-enter working secrets.
 */

export type IntegrationOperationalStatus =
  | "operational"
  | "operational_via_env"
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
    return "operational";
  }
  // Runtime getProviderCredentials treats env as enabled even when DB toggle is off.
  if (!row.isEnabled && row.hasEnvFallback) {
    return "operational_via_env";
  }
  if (row.isEnabled && !credsPresent) {
    return "enabled_missing_credentials";
  }
  if (row.hasSecret && !row.isEnabled) {
    return "configured_disabled";
  }
  return "not_configured";
}

export function integrationOperationalLabel(status: IntegrationOperationalStatus): string {
  switch (status) {
    case "operational":
      return "Operational";
    case "operational_via_env":
      return "Operational via environment";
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
    case "operational_via_env":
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
