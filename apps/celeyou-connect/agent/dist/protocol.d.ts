export declare const APPROVED_NFC_HOSTS: Set<string>;
export type SignedCommandEnvelope = {
    commandId: string;
    workstationId: string;
    jobId?: string | null;
    physicalCardId?: string | null;
    operation: string;
    expectedUrl?: string | null;
    nonce: string;
    expiresAtIso: string;
    signature: string;
};
export declare function assertApprovedCommandNfcDestination(url: string): string;
export declare function verifySignedCommand(envelope: SignedCommandEnvelope, commandSigningKey: string, seenNonces: Set<string>, now?: Date): {
    ok: true;
} | {
    ok: false;
    reason: "EXPIRED" | "REPLAYED" | "INVALID_SIGNATURE";
};
export declare function redactAgentDiagnosticPayload<T>(value: T): T;
