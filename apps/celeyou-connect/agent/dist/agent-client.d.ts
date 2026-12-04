import type { DeviceDescriptor, INfcAdapter } from "./adapters/types";
/** Version of this agent package (reads agent/package.json relative to src/ or dist/). */
export declare function getAgentVersion(): string;
export type StoredWorkstationCredentials = {
    serverBaseUrl: string;
    workstationId: string;
    workstationCode: string;
    workstationName: string;
    workstationSecret: string;
    sessionToken: string;
    commandSigningKey: string;
    pairedAtIso: string;
};
export interface CredentialVault {
    load(): Promise<StoredWorkstationCredentials | null>;
    save(creds: StoredWorkstationCredentials): Promise<void>;
    clear(): Promise<void>;
}
export type AgentStatusSnapshot = {
    connectionState: "UNPAIRED" | "CONNECTING" | "ONLINE" | "RECONNECTING" | "UNAUTHORIZED";
    serverBaseUrl: string | null;
    workstationCode: string | null;
    workstationName: string | null;
    lastHeartbeatAtIso: string | null;
    lastError: string | null;
    devices: DeviceDescriptor[];
    protocolVersion: string;
};
export declare class CeleYouConnectAgent {
    private adapters;
    private vault;
    private creds;
    private seenNonces;
    private running;
    private backoffMs;
    private requestTimeoutMs;
    private timer;
    private status;
    private listeners;
    constructor(opts: {
        adapters: INfcAdapter[];
        vault: CredentialVault;
        requestTimeoutMs?: number;
    });
    onStatus(cb: (snap: AgentStatusSnapshot) => void): () => void;
    getStatus(): AgentStatusSnapshot;
    private emitStatus;
    initialize(): Promise<void>;
    pair(input: {
        serverBaseUrl: string;
        workstationCode: string;
        pairingCode: string;
        appVersion?: string;
    }): Promise<StoredWorkstationCredentials>;
    unpair(): Promise<void>;
    discoverAllDevices(): Promise<DeviceDescriptor[]>;
    collectRedactedDiagnostics(): Promise<{
        status: AgentStatusSnapshot;
        platform: NodeJS.Platform;
        arch: string;
        nodeVersion: string;
        adapters: import("./adapters/types").AdapterDiagnostics[];
        timestampIso: string;
    }>;
    private authHeaders;
    tickOnce(appVersion?: string): Promise<void>;
    private executeAuthorizedCommand;
    private reportResult;
    start(appVersion?: string): void;
    stop(): void;
}
