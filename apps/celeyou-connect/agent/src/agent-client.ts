import { checkDeviceCanPerform } from "./capability-gate";
import { buildDiagnosticsReport } from "./diagnostics-report";
import { ConnectUserError, networkError, pairingErrorFromResponse } from "./pairing-errors";
import { getNativeRuntimeInfo } from "./native-runtime";
import { validateServerBaseUrl } from "./server-url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DeviceDescriptor, INfcAdapter } from "./adapters/types";
import { hexToBytes } from "./ndef-codec";
import {
  assertApprovedCommandNfcDestination,
  redactAgentDiagnosticPayload,
  verifySignedCommand,
  type SignedCommandEnvelope,
} from "./protocol";

/** Every network call is bounded so a hung server can never freeze the agent loop. */
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

/** Version of this agent package (reads agent/package.json relative to src/ or dist/). */
export function getAgentVersion(): string {
  try {
    const raw = fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8");
    return (JSON.parse(raw) as { version?: string }).version ?? "unknown";
  } catch {
    return "unknown";
  }
}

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

export class CeleYouConnectAgent {
  private adapters: INfcAdapter[];
  private vault: CredentialVault;
  private creds: StoredWorkstationCredentials | null = null;
  private seenNonces = new Set<string>();
  private running = false;
  private backoffMs = 2000;
  private requestTimeoutMs: number;
  private allowInsecureLocalhost: boolean;
  private timer: NodeJS.Timeout | null = null;
  private status: AgentStatusSnapshot = {
    connectionState: "UNPAIRED",
    serverBaseUrl: null,
    workstationCode: null,
    workstationName: null,
    lastHeartbeatAtIso: null,
    lastError: null,
    devices: [],
    protocolVersion: "1.0",
  };
  private listeners = new Set<(snap: AgentStatusSnapshot) => void>();

  constructor(opts: {
    adapters: INfcAdapter[];
    vault: CredentialVault;
    requestTimeoutMs?: number;
    /** Development only: permit plain HTTP to loopback hosts when pairing. Defaults to false (HTTPS only). */
    allowInsecureLocalhost?: boolean;
  }) {
    this.allowInsecureLocalhost = opts.allowInsecureLocalhost ?? false;
    this.requestTimeoutMs = opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.adapters = opts.adapters;
    this.vault = opts.vault;
  }

  onStatus(cb: (snap: AgentStatusSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getStatus());
    return () => {
      this.listeners.delete(cb);
    };
  }

  getStatus(): AgentStatusSnapshot {
    return { ...this.status, devices: [...this.status.devices] };
  }

  private emitStatus(patch: Partial<AgentStatusSnapshot>) {
    this.status = { ...this.status, ...patch };
    for (const cb of this.listeners) {
      cb(this.getStatus());
    }
  }

  async initialize(): Promise<void> {
    this.creds = await this.vault.load();
    if (this.creds) {
      this.emitStatus({
        connectionState: "CONNECTING",
        serverBaseUrl: this.creds.serverBaseUrl,
        workstationCode: this.creds.workstationCode,
        workstationName: this.creds.workstationName,
      });
    }
  }

  /** True while a pairing request is on the wire; guards against repeated clicks / double submission. */
  private pairingInFlight = false;

  /** Paired with credentials the server has not rejected. Pairing again would only burn a pairing code. */
  isAuthenticated(): boolean {
    return Boolean(this.creds) && this.status.connectionState !== "UNAUTHORIZED";
  }

  async pair(input: {
    serverBaseUrl: string;
    workstationCode: string;
    pairingCode: string;
    appVersion?: string;
  }): Promise<StoredWorkstationCredentials> {
    // Refuse BEFORE any network call so a redundant attempt can never consume a single-use code, and a failure can
    // never touch the credentials that are already working.
    if (this.pairingInFlight) throw new ConnectUserError("PAIRING_IN_PROGRESS");
    if (this.isAuthenticated()) throw new ConnectUserError("ALREADY_PAIRED");
    this.pairingInFlight = true;
    try {
      let base: string;
      try {
        base = validateServerBaseUrl(input.serverBaseUrl, { allowInsecureLocalhost: this.allowInsecureLocalhost });
      } catch (err) {
        throw new ConnectUserError("SERVER_URL_REJECTED", err instanceof Error ? err.message : undefined);
      }
      if (!input.workstationCode?.trim() || !input.pairingCode?.trim()) throw new ConnectUserError("INVALID_INPUT");

      let res: Response;
      try {
        res = await fetch(`${base}/api/celeyou/connect-agent/pair`, {
          method: "POST",
          signal: AbortSignal.timeout(this.requestTimeoutMs),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workstationCode: input.workstationCode.trim(),
            pairingCode: input.pairingCode.trim(),
            hostname: os.hostname(),
            osPlatform: os.platform(),
            osArch: os.arch(),
            appVersion: input.appVersion ?? "1.0.0",
          }),
        });
      } catch {
        throw networkError();
      }
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: {
          workstationId: string;
          workstationCode: string;
          workstationName: string;
          workstationSecret: string;
          sessionToken: string;
          commandSigningKey: string;
        };
      } | null;
      if (!res.ok || !json?.success || !json.data) {
        throw pairingErrorFromResponse(res.status, json);
      }

      const creds: StoredWorkstationCredentials = {
        serverBaseUrl: base,
        workstationId: json.data.workstationId,
        workstationCode: json.data.workstationCode,
        workstationName: json.data.workstationName,
        workstationSecret: json.data.workstationSecret,
        sessionToken: json.data.sessionToken,
        commandSigningKey: json.data.commandSigningKey,
        pairedAtIso: new Date().toISOString(),
      };
      // Only replace stored credentials after the server has accepted the new pairing.
      await this.vault.save(creds);
      this.creds = creds;
      this.emitStatus({
        connectionState: "ONLINE",
        serverBaseUrl: creds.serverBaseUrl,
        workstationCode: creds.workstationCode,
        workstationName: creds.workstationName,
        lastError: null,
      });
      return creds;
    } finally {
      this.pairingInFlight = false;
    }
  }

  /**
   * Controlled reconnect using the credentials already stored in the vault. Never contacts the pairing endpoint and
   * never needs a pairing code. If the server rejects the credentials the state becomes UNAUTHORIZED (re-pair needed).
   */
  reconnectNow(appVersion = "1.0.0"): void {
    if (!this.creds) throw new ConnectUserError("NOT_PAIRED");
    this.stop();
    this.backoffMs = 2000;
    this.emitStatus({ connectionState: "CONNECTING", lastError: null });
    this.start(appVersion);
  }

  async unpair(): Promise<void> {
    this.stop();
    await this.vault.clear();
    this.creds = null;
    this.emitStatus({
      connectionState: "UNPAIRED",
      serverBaseUrl: null,
      workstationCode: null,
      workstationName: null,
      lastHeartbeatAtIso: null,
      lastError: null,
    });
  }

  async discoverAllDevices(): Promise<DeviceDescriptor[]> {
    const raw: DeviceDescriptor[] = [];
    for (const adapter of this.adapters) {
      if (adapter.isSimulated && process.env.NODE_ENV === "production") continue;
      try {
        const list = await adapter.discoverDevices();
        raw.push(...list);
      } catch {
        // Adapter diagnostic captures runtime discovery failures honestly
      }
    }

    const richHidVidPids = new Set(
      raw
        .filter((d) => d.adapterType === "usb-hid" && d.vendorId && d.productId)
        .map((d) => `${d.vendorId!.toLowerCase()}:${d.productId!.toLowerCase()}`)
    );
    const richSerialVidPids = new Set(
      raw
        .filter((d) => d.adapterType === "usb-serial" && d.vendorId && d.productId)
        .map((d) => `${d.vendorId!.toLowerCase()}:${d.productId!.toLowerCase()}`)
    );

    const out = raw.filter((d) => {
      if (d.adapterType !== "native-usb" || !d.vendorId || !d.productId) return true;
      const key = `${d.vendorId.toLowerCase()}:${d.productId.toLowerCase()}`;
      if (d.connectionProtocol.includes("0x03") && richHidVidPids.has(key)) return false;
      if (d.connectionProtocol.includes("0x02") && richSerialVidPids.has(key)) return false;
      return true;
    });

    this.emitStatus({ devices: out });
    return out;
  }

  async collectRedactedDiagnostics(opts: { appVersion?: string } = {}) {
    const adapters = await Promise.all(this.adapters.map((a) => a.getDiagnostics()));
    const st = this.getStatus();
    return buildDiagnosticsReport({
      appVersion: opts.appVersion ?? getAgentVersion(),
      agentVersion: getAgentVersion(),
      protocolVersion: st.protocolVersion,
      runtime: getNativeRuntimeInfo(),
      connection: {
        state: st.connectionState,
        workstationCode: st.workstationCode,
        serverBaseUrl: st.serverBaseUrl,
        lastHeartbeatAtIso: st.lastHeartbeatAtIso,
        lastError: st.lastError,
      },
      devices: st.devices,
      adapters,
    });
  }

  private authHeaders(creds: StoredWorkstationCredentials) {
    return {
      "Content-Type": "application/json",
      "x-celeyou-workstation-id": creds.workstationId,
      "x-celeyou-session-token": creds.sessionToken,
      Authorization: `Bearer ${creds.workstationSecret}`,
    };
  }

  async tickOnce(appVersion = "1.0.0"): Promise<void> {
    const devices = await this.discoverAllDevices();
    if (!this.creds) return;
    const creds = this.creds;

    const hbRes = await fetch(`${creds.serverBaseUrl}/api/celeyou/connect-agent/heartbeat`, {
      method: "POST",
      signal: AbortSignal.timeout(this.requestTimeoutMs),
      headers: this.authHeaders(creds),
      body: JSON.stringify({
        osPlatform: os.platform(),
        osArch: os.arch(),
        appVersion,
        protocolVersion: "1.0",
        diagnostics: {
          agentVersion: getAgentVersion(),
          runtime: {
            node: process.versions.node,
            electron: process.versions.electron ?? null,
            abi: process.versions.modules,
          },
          readersDetected: devices.length,
        },
        devices: devices.map((d) => ({
          adapterType: d.adapterType,
          transportId: d.transportId,
          manufacturer: d.manufacturer,
          model: d.model,
          vendorId: d.vendorId ?? null,
          productId: d.productId ?? null,
          serialNumber: d.serialNumber ?? null,
          firmwareVersion: d.firmwareVersion ?? null,
          capabilities: d.capabilities,
          diagnostics: {
            connectionProtocol: d.connectionProtocol,
            driverGuidance: d.driverGuidance ?? null,
            ...(d.diagnostics ?? {}),
          },
          isSimulated: Boolean(d.isSimulated),
        })),
      }),
    });

    if (hbRes.status === 401 || hbRes.status === 403) {
      // Rejected credentials will not start working by retrying every 2 s: slow down (an operator Reconnect or
      // re-pair resets this) instead of hammering the server.
      this.backoffMs = 30_000;
      this.emitStatus({
        connectionState: "UNAUTHORIZED",
        lastError: "Workstation credentials rejected or revoked.",
      });
      return;
    }
    if (!hbRes.ok) {
      throw new Error(`Heartbeat failed (${hbRes.status})`);
    }

    this.backoffMs = 2000;
    this.emitStatus({
      connectionState: "ONLINE",
      lastHeartbeatAtIso: new Date().toISOString(),
      lastError: null,
    });

    // Poll for next authorized command
    const pollRes = await fetch(`${creds.serverBaseUrl}/api/celeyou/connect-agent/commands/poll`, {
      method: "POST",
      signal: AbortSignal.timeout(this.requestTimeoutMs),
      headers: this.authHeaders(creds),
    });
    if (!pollRes.ok) return;
    const pollJson = (await pollRes.json()) as {
      data?: {
        command: {
          commandId: string;
          workstationId: string;
          jobId?: string | null;
          physicalCardId?: string | null;
          operation: string;
          payload: Record<string, unknown>;
          nonce: string;
          expiresAtIso: string;
          signature: string;
        } | null;
      };
    };
    const cmd = pollJson.data?.command;
    if (!cmd) return;

    await this.executeAuthorizedCommand(creds, cmd, devices);
  }

  private async executeAuthorizedCommand(
    creds: StoredWorkstationCredentials,
    cmd: {
      commandId: string;
      workstationId: string;
      jobId?: string | null;
      physicalCardId?: string | null;
      operation: string;
      payload: Record<string, unknown>;
      nonce: string;
      expiresAtIso: string;
      signature: string;
    },
    devices: DeviceDescriptor[]
  ) {
    const expectedUrl =
      typeof cmd.payload?.expectedUrl === "string" ? cmd.payload.expectedUrl : null;
    const envelope: SignedCommandEnvelope = {
      commandId: cmd.commandId,
      workstationId: cmd.workstationId,
      jobId: cmd.jobId ?? null,
      physicalCardId: cmd.physicalCardId ?? null,
      operation: cmd.operation,
      expectedUrl,
      nonce: cmd.nonce,
      expiresAtIso: cmd.expiresAtIso,
      signature: cmd.signature,
    };

    const verified = verifySignedCommand(envelope, creds.commandSigningKey, this.seenNonces);
    if (!verified.ok) {
      await this.reportResult(creds, cmd.commandId, {
        outcome: "FAILED",
        errorCode: "WORKSTATION_UNAUTHORIZED",
        message: `Command verification failed: ${verified.reason}`,
      });
      return;
    }

    const transportId =
      typeof cmd.payload?.transportId === "string" && cmd.payload.transportId ? cmd.payload.transportId : undefined;
    // Strict selection: a command bound to one reader must never run on a different one.
    const targetDevice = transportId ? devices.find((d) => d.transportId === transportId) : undefined;
    const adapter = targetDevice
      ? this.adapters.find((a) => a.adapterType === targetDevice.adapterType)
      : undefined;

    if (!targetDevice || !adapter) {
      await this.reportResult(creds, cmd.commandId, {
        outcome: "FAILED",
        errorCode: "DEVICE_NOT_FOUND",
        message: "No compatible NFC reader attached to execute command.",
      });
      return;
    }

    // Fail closed against the reader's LIVE capabilities, regardless of what the Hub believed when it queued the command.
    const gate = checkDeviceCanPerform(cmd.operation, targetDevice);
    if (!gate.ok) {
      await this.reportResult(creds, cmd.commandId, {
        outcome: "FAILED",
        adapterType: adapter.adapterType,
        adapterVersion: adapter.adapterVersion,
        isSimulated: adapter.isSimulated,
        errorCode: gate.errorCode,
        message: gate.message,
      });
      return;
    }

    try {
      if (cmd.operation === "READ" || cmd.operation === "VERIFY") {
        const read = await adapter.readNdef(targetDevice.transportId);
        const matched = expectedUrl ? read.primaryUri === expectedUrl : true;
        await this.reportResult(creds, cmd.commandId, {
          outcome: matched ? "SUCCEEDED" : "FAILED",
          adapterType: adapter.adapterType,
          adapterVersion: adapter.adapterVersion,
          deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
          uidHex: read.uidHex ?? null,
          chipTechnology: read.chipTechnology,
          detectedCapacityBytes: read.detectedCapacityBytes,
          observedPrimaryUri: read.primaryUri,
          readbackMatched: matched,
          isSimulated: adapter.isSimulated,
          errorCode: matched ? null : "NDEF_VERIFICATION_FAILED",
          message: matched ? "Card readback succeeded." : "Readback destination mismatch.",
        });
      } else if (cmd.operation === "WRITE" || cmd.operation === "REWRITE") {
        if (!expectedUrl || typeof cmd.payload?.tlvHex !== "string") {
          throw new Error("DESTINATION_INVALID: Missing signed NDEF TLV payload.");
        }
        const safeUrl = assertApprovedCommandNfcDestination(expectedUrl);
        const tlvBytes = hexToBytes(cmd.payload.tlvHex);
        const writeRes = await adapter.writeAndVerifyNdef({
          transportId: targetDevice.transportId,
          expectedUrl: safeUrl,
          tlvBytes,
          allowOverwrite: Boolean(cmd.payload?.allowOverwrite) || cmd.operation === "REWRITE",
        });
        await this.reportResult(creds, cmd.commandId, {
          outcome:
            writeRes.readbackVerified
              ? "SUCCEEDED"
              : writeRes.errorCode === "WRITE_OUTCOME_UNKNOWN"
                ? "WRITE_OUTCOME_UNKNOWN"
                : "FAILED",
          adapterType: adapter.adapterType,
          adapterVersion: adapter.adapterVersion,
          deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
          uidHex: writeRes.uidHex ?? null,
          chipTechnology: writeRes.chipTechnology,
          detectedCapacityBytes: writeRes.detectedCapacityBytes,
          observedPrimaryUri: writeRes.observedPrimaryUri,
          readbackMatched: writeRes.readbackVerified,
          isSimulated: adapter.isSimulated,
          errorCode: writeRes.errorCode ?? null,
          message: writeRes.message ?? null,
        });
      } else if (cmd.operation === "FORMAT") {
        await adapter.formatCard(targetDevice.transportId);
        await this.reportResult(creds, cmd.commandId, {
          outcome: "SUCCEEDED",
          adapterType: adapter.adapterType,
          adapterVersion: adapter.adapterVersion,
          deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
          isSimulated: adapter.isSimulated,
          message: "Card formatted as blank NDEF TLV.",
        });
      } else if (cmd.operation === "RESET") {
        await adapter.resetDevice(targetDevice.transportId);
        await this.reportResult(creds, cmd.commandId, {
          outcome: "SUCCEEDED",
          adapterType: adapter.adapterType,
          adapterVersion: adapter.adapterVersion,
          deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
          message: "Device reset completed.",
        });
      } else {
        await this.reportResult(creds, cmd.commandId, {
          outcome: "FAILED",
          errorCode: "DEVICE_UNSUPPORTED",
          message: `Unsupported operation: ${cmd.operation}`,
        });
      }
    } catch (err) {
      await this.reportResult(creds, cmd.commandId, {
        outcome: "FAILED",
        adapterType: adapter.adapterType,
        adapterVersion: adapter.adapterVersion,
        isSimulated: adapter.isSimulated,
        errorCode: "NDEF_WRITE_FAILED",
        message: err instanceof Error ? err.message : "Hardware command execution failed.",
      });
    }
  }

  private async reportResult(
    creds: StoredWorkstationCredentials,
    commandId: string,
    payload: Record<string, unknown>
  ) {
    await fetch(`${creds.serverBaseUrl}/api/celeyou/connect-agent/commands/${commandId}/result`, {
      method: "POST",
      signal: AbortSignal.timeout(this.requestTimeoutMs),
      headers: this.authHeaders(creds),
      body: JSON.stringify(payload),
    });
  }

  start(appVersion = "1.0.0") {
    if (this.running) return;
    this.running = true;
    const loop = async () => {
      if (!this.running) return;
      try {
        await this.tickOnce(appVersion);
      } catch (err) {
        this.backoffMs = Math.min(30_000, this.backoffMs * 2);
        this.emitStatus({
          connectionState: this.creds ? "RECONNECTING" : "UNPAIRED",
          lastError: err instanceof Error ? err.message : "Network connection interrupted.",
        });
      }
      if (this.running) {
        this.timer = setTimeout(() => void loop(), this.backoffMs);
      }
    };
    void loop();
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** Stop and release native adapter handles (PC/SC context etc.) so the host process can exit cleanly. */
  async dispose(): Promise<void> {
    this.stop();
    await Promise.all(this.adapters.map((a) => a.dispose?.().catch(() => undefined)));
  }
}
