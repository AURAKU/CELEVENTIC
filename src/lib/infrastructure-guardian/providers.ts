/**
 * Provider-independent infrastructure contracts (GUARDIAN-07 / GUARDIAN-13).
 *
 * Core logic depends only on these capability contracts. Provider adapters
 * implement them. In this phase only local adapters exist that can measure
 * anything, and they report only facts they measured at call time. Every
 * remote provider (Hostinger, Hetzner, AWS, S3-compatible storage, external
 * backup, Cloudflare) is NOT_CONFIGURED: no credentials, hosts, or remote
 * clients exist, so no connectivity, inventory, or metric is ever invented.
 */

export const INFRASTRUCTURE_CAPABILITIES = [
  "identity",
  "environment",
  "serverInventory",
  "resourceMeasurements",
  "storageHealth",
  "backupDestinations",
  "deploymentExecution",
  "releaseManagement",
  "networkHealth",
  "databaseOperations",
  "objectStorage",
  "alertDelivery",
  "incidentManagement",
  "recoveryOperations",
] as const;

export type InfrastructureCapability = (typeof INFRASTRUCTURE_CAPABILITIES)[number];

export const PROVIDER_IDS = [
  "local-host",
  "local-sqlite",
  "hostinger-vps",
  "hetzner-cloud",
  "hetzner-dedicated",
  "aws",
  "s3-compatible-object-storage",
  "external-encrypted-backup",
  "cloudflare-edge",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export type CapabilityReport<T = unknown> =
  | { status: "MEASURED"; measuredAt: string; method: string; value: T }
  | { status: "NOT_CONFIGURED"; reason: string }
  | { status: "UNSUPPORTED"; reason: string }
  | { status: "ERROR"; error: string };

export interface CapabilityRequest {
  /** Path to measure for storageHealth / databaseOperations on local adapters. */
  path?: string;
}

export type ProviderConfigurationStatus = "LOCAL" | "NOT_CONFIGURED";

export interface InfrastructureProviderAdapter {
  id: ProviderId;
  displayName: string;
  configurationStatus: ProviderConfigurationStatus;
  supportedCapabilities: readonly InfrastructureCapability[];
  report(capability: InfrastructureCapability, request?: CapabilityRequest): CapabilityReport;
}

export interface HostIdentity {
  hostname: string;
  platform: string;
  arch: string;
  nodeVersion: string;
}

export interface ResourceMeasurement {
  totalMemoryBytes: number;
  freeMemoryBytes: number;
  logicalCpuCount: number;
  loadAverage: [number, number, number];
}

export interface StorageMeasurement {
  measuredPath: string;
  availableBytes: number;
  totalBytes: number;
}

export interface DatabaseOperationsMeasurement {
  path: string;
  integrityOk: boolean;
  foreignKeyViolationCount: number;
  journalMode: string;
}

export interface LocalProbes {
  now: () => Date;
  identity: () => HostIdentity;
  resources: () => ResourceMeasurement;
  storage: (path: string) => StorageMeasurement;
  database: (path: string) => DatabaseOperationsMeasurement;
}

function measured<T>(probes: LocalProbes, method: string, read: () => T): CapabilityReport<T> {
  try {
    const value = read();
    return { status: "MEASURED", measuredAt: probes.now().toISOString(), method, value };
  } catch (error) {
    return { status: "ERROR", error: (error as Error).message };
  }
}

export function createLocalHostAdapter(probes: LocalProbes): InfrastructureProviderAdapter {
  return {
    id: "local-host",
    displayName: "Local host (this machine)",
    configurationStatus: "LOCAL",
    supportedCapabilities: ["identity", "resourceMeasurements", "storageHealth"],
    report(capability, request) {
      switch (capability) {
        case "identity":
          return measured(probes, "node:os", probes.identity);
        case "resourceMeasurements":
          return measured(probes, "node:os", probes.resources);
        case "storageHealth":
          if (!request?.path) return { status: "ERROR", error: "storageHealth requires an explicit path to measure" };
          return measured(probes, "statfs", () => probes.storage(request.path as string));
        default:
          return { status: "UNSUPPORTED", reason: `the local host adapter does not provide ${capability}` };
      }
    },
  };
}

export function createLocalSqliteAdapter(probes: LocalProbes): InfrastructureProviderAdapter {
  return {
    id: "local-sqlite",
    displayName: "Local SQLite file",
    configurationStatus: "LOCAL",
    supportedCapabilities: ["databaseOperations"],
    report(capability, request) {
      if (capability !== "databaseOperations") {
        return { status: "UNSUPPORTED", reason: `the local SQLite adapter does not provide ${capability}` };
      }
      if (!request?.path) return { status: "ERROR", error: "databaseOperations requires an explicit database path" };
      return measured(probes, "sqlite3 CLI (read-only)", () => probes.database(request.path as string));
    },
  };
}

const REMOTE_PROVIDERS: readonly { id: ProviderId; displayName: string }[] = [
  { id: "hostinger-vps", displayName: "Hostinger VPS (current production)" },
  { id: "hetzner-cloud", displayName: "Hetzner Cloud" },
  { id: "hetzner-dedicated", displayName: "Hetzner dedicated server" },
  { id: "aws", displayName: "Amazon Web Services (DEFERRED)" },
  { id: "s3-compatible-object-storage", displayName: "S3-compatible object storage" },
  { id: "external-encrypted-backup", displayName: "External encrypted backup provider" },
  { id: "cloudflare-edge", displayName: "Cloudflare edge" },
];

export function createNotConfiguredAdapter(id: ProviderId, displayName: string): InfrastructureProviderAdapter {
  const reason = `${displayName}: no credentials, hosts, or remote client are configured in this phase; nothing was contacted and no value is reported`;
  return {
    id,
    displayName,
    configurationStatus: "NOT_CONFIGURED",
    supportedCapabilities: [],
    report() {
      return { status: "NOT_CONFIGURED", reason };
    },
  };
}

export interface ProviderRegistry {
  adapters: readonly InfrastructureProviderAdapter[];
  get(id: ProviderId): InfrastructureProviderAdapter;
}

export function createProviderRegistry(probes: LocalProbes): ProviderRegistry {
  const adapters: InfrastructureProviderAdapter[] = [
    createLocalHostAdapter(probes),
    createLocalSqliteAdapter(probes),
    ...REMOTE_PROVIDERS.map((p) => createNotConfiguredAdapter(p.id, p.displayName)),
  ];
  const byId = new Map(adapters.map((a) => [a.id, a]));
  return {
    adapters,
    get(id) {
      const adapter = byId.get(id);
      if (!adapter) throw new Error(`unknown provider ${id}`);
      return adapter;
    },
  };
}

export type CapabilityAvailability = "AVAILABLE_LOCAL" | "UNSUPPORTED" | "NOT_CONFIGURED";

export interface ProviderStatusRow {
  id: ProviderId;
  displayName: string;
  configurationStatus: ProviderConfigurationStatus;
  capabilities: Record<InfrastructureCapability, CapabilityAvailability>;
}

/** Declared availability only; describing the registry never measures or contacts anything. */
export function describeProviderRegistry(registry: ProviderRegistry): ProviderStatusRow[] {
  return registry.adapters.map((adapter) => {
    const capabilities = {} as Record<InfrastructureCapability, CapabilityAvailability>;
    for (const capability of INFRASTRUCTURE_CAPABILITIES) {
      capabilities[capability] =
        adapter.configurationStatus === "NOT_CONFIGURED"
          ? "NOT_CONFIGURED"
          : adapter.supportedCapabilities.includes(capability)
            ? "AVAILABLE_LOCAL"
            : "UNSUPPORTED";
    }
    return {
      id: adapter.id,
      displayName: adapter.displayName,
      configurationStatus: adapter.configurationStatus,
      capabilities,
    };
  });
}
