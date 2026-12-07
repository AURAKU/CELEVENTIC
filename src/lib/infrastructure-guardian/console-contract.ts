/**
 * Admin infrastructure console contract (GUARDIAN-12 / GUARDIAN-24).
 * Types and capability names only. There is no route, no shell, and no data.
 */

export const CONSOLE_VIEW_PERMISSION = "infrastructure.view";
export const CONSOLE_APPROVE_PERMISSION = "infrastructure.approve";

export const CONSOLE_SECTIONS = [
  "multiProviderOverview",
  "environmentHealth",
  "serverInventory",
  "databaseHealth",
  "containerHealth",
  "backgroundWorkerHealth",
  "queueHealth",
  "storageUtilization",
  "backupVerification",
  "recoveryReadiness",
  "deploymentHistory",
  "securityIncidents",
  "tlsHealth",
  "infrastructureExpenditure",
  "capacityPlanning",
  "productInfrastructureDependencies",
  "migrationReadiness",
  "providerConnectivity",
] as const;

export type ConsoleSection = (typeof CONSOLE_SECTIONS)[number];

/** Explicitly absent. A console must not grow these by implication. */
export const CONSOLE_FORBIDDEN_CAPABILITIES = [
  "unrestrictedShell",
  "secretDisclosure",
  "rawCustomerDatabaseDownload",
  "privateBackupDownload",
  "fabricatedStatistics",
  "automaticProvisioning",
] as const;

export interface ConsolePageRequest {
  section: ConsoleSection;
  permission: typeof CONSOLE_VIEW_PERMISSION | typeof CONSOLE_APPROVE_PERMISSION;
  cursor: string | null;
  limit: number;
}

export interface ConsolePage<T> {
  section: ConsoleSection;
  items: readonly T[];
  nextCursor: string | null;
  fabricated: false;
}

export function consolePageRequestIsValid(request: ConsolePageRequest): boolean {
  return (
    (CONSOLE_SECTIONS as readonly string[]).includes(request.section) &&
    (request.permission === CONSOLE_VIEW_PERMISSION || request.permission === CONSOLE_APPROVE_PERMISSION) &&
    Number.isInteger(request.limit) &&
    request.limit >= 1 &&
    request.limit <= 100
  );
}

export function emptyConsolePage<T>(section: ConsoleSection): ConsolePage<T> {
  return { section, items: [], nextCursor: null, fabricated: false };
}
