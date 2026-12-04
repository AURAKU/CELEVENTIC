"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CeleYouConnectAgent = void 0;
exports.getAgentVersion = getAgentVersion;
const node_fs_1 = __importDefault(require("node:fs"));
const node_os_1 = __importDefault(require("node:os"));
const node_path_1 = __importDefault(require("node:path"));
const ndef_codec_1 = require("./ndef-codec");
const protocol_1 = require("./protocol");
/** Every network call is bounded so a hung server can never freeze the agent loop. */
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
/** Version of this agent package (reads agent/package.json relative to src/ or dist/). */
function getAgentVersion() {
    try {
        const raw = node_fs_1.default.readFileSync(node_path_1.default.join(__dirname, "..", "package.json"), "utf8");
        return JSON.parse(raw).version ?? "unknown";
    }
    catch {
        return "unknown";
    }
}
class CeleYouConnectAgent {
    adapters;
    vault;
    creds = null;
    seenNonces = new Set();
    running = false;
    backoffMs = 2000;
    requestTimeoutMs;
    timer = null;
    status = {
        connectionState: "UNPAIRED",
        serverBaseUrl: null,
        workstationCode: null,
        workstationName: null,
        lastHeartbeatAtIso: null,
        lastError: null,
        devices: [],
        protocolVersion: "1.0",
    };
    listeners = new Set();
    constructor(opts) {
        this.requestTimeoutMs = opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
        this.adapters = opts.adapters;
        this.vault = opts.vault;
    }
    onStatus(cb) {
        this.listeners.add(cb);
        cb(this.getStatus());
        return () => {
            this.listeners.delete(cb);
        };
    }
    getStatus() {
        return { ...this.status, devices: [...this.status.devices] };
    }
    emitStatus(patch) {
        this.status = { ...this.status, ...patch };
        for (const cb of this.listeners) {
            cb(this.getStatus());
        }
    }
    async initialize() {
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
    async pair(input) {
        const base = input.serverBaseUrl.replace(/\/+$/, "");
        const res = await fetch(`${base}/api/celeyou/connect-agent/pair`, {
            method: "POST",
            signal: AbortSignal.timeout(this.requestTimeoutMs),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                workstationCode: input.workstationCode,
                pairingCode: input.pairingCode,
                hostname: node_os_1.default.hostname(),
                osPlatform: node_os_1.default.platform(),
                osArch: node_os_1.default.arch(),
                appVersion: input.appVersion ?? "1.0.0",
            }),
        });
        const json = (await res.json());
        if (!res.ok || !json.success || !json.data) {
            throw new Error(json.error ?? "Pairing failed.");
        }
        const creds = {
            serverBaseUrl: base,
            workstationId: json.data.workstationId,
            workstationCode: json.data.workstationCode,
            workstationName: json.data.workstationName,
            workstationSecret: json.data.workstationSecret,
            sessionToken: json.data.sessionToken,
            commandSigningKey: json.data.commandSigningKey,
            pairedAtIso: new Date().toISOString(),
        };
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
    }
    async unpair() {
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
    async discoverAllDevices() {
        const raw = [];
        for (const adapter of this.adapters) {
            if (adapter.isSimulated && process.env.NODE_ENV === "production")
                continue;
            try {
                const list = await adapter.discoverDevices();
                raw.push(...list);
            }
            catch {
                // Adapter diagnostic captures runtime discovery failures honestly
            }
        }
        const richHidVidPids = new Set(raw
            .filter((d) => d.adapterType === "usb-hid" && d.vendorId && d.productId)
            .map((d) => `${d.vendorId.toLowerCase()}:${d.productId.toLowerCase()}`));
        const richSerialVidPids = new Set(raw
            .filter((d) => d.adapterType === "usb-serial" && d.vendorId && d.productId)
            .map((d) => `${d.vendorId.toLowerCase()}:${d.productId.toLowerCase()}`));
        const out = raw.filter((d) => {
            if (d.adapterType !== "native-usb" || !d.vendorId || !d.productId)
                return true;
            const key = `${d.vendorId.toLowerCase()}:${d.productId.toLowerCase()}`;
            if (d.connectionProtocol.includes("0x03") && richHidVidPids.has(key))
                return false;
            if (d.connectionProtocol.includes("0x02") && richSerialVidPids.has(key))
                return false;
            return true;
        });
        this.emitStatus({ devices: out });
        return out;
    }
    async collectRedactedDiagnostics() {
        const adapters = await Promise.all(this.adapters.map((a) => a.getDiagnostics()));
        return (0, protocol_1.redactAgentDiagnosticPayload)({
            status: this.getStatus(),
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            nodeVersion: process.version,
            adapters,
            timestampIso: new Date().toISOString(),
        });
    }
    authHeaders(creds) {
        return {
            "Content-Type": "application/json",
            "x-celeyou-workstation-id": creds.workstationId,
            "x-celeyou-session-token": creds.sessionToken,
            Authorization: `Bearer ${creds.workstationSecret}`,
        };
    }
    async tickOnce(appVersion = "1.0.0") {
        const devices = await this.discoverAllDevices();
        if (!this.creds)
            return;
        const creds = this.creds;
        const hbRes = await fetch(`${creds.serverBaseUrl}/api/celeyou/connect-agent/heartbeat`, {
            method: "POST",
            signal: AbortSignal.timeout(this.requestTimeoutMs),
            headers: this.authHeaders(creds),
            body: JSON.stringify({
                osPlatform: node_os_1.default.platform(),
                osArch: node_os_1.default.arch(),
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
        if (!pollRes.ok)
            return;
        const pollJson = (await pollRes.json());
        const cmd = pollJson.data?.command;
        if (!cmd)
            return;
        await this.executeAuthorizedCommand(creds, cmd, devices);
    }
    async executeAuthorizedCommand(creds, cmd, devices) {
        const expectedUrl = typeof cmd.payload?.expectedUrl === "string" ? cmd.payload.expectedUrl : null;
        const envelope = {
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
        const verified = (0, protocol_1.verifySignedCommand)(envelope, creds.commandSigningKey, this.seenNonces);
        if (!verified.ok) {
            await this.reportResult(creds, cmd.commandId, {
                outcome: "FAILED",
                errorCode: "WORKSTATION_UNAUTHORIZED",
                message: `Command verification failed: ${verified.reason}`,
            });
            return;
        }
        const transportId = typeof cmd.payload?.transportId === "string" ? cmd.payload.transportId : devices[0]?.transportId;
        const targetDevice = devices.find((d) => d.transportId === transportId) ?? devices[0];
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
            }
            else if (cmd.operation === "WRITE" || cmd.operation === "REWRITE") {
                if (!expectedUrl || typeof cmd.payload?.tlvHex !== "string") {
                    throw new Error("DESTINATION_INVALID: Missing signed NDEF TLV payload.");
                }
                const safeUrl = (0, protocol_1.assertApprovedCommandNfcDestination)(expectedUrl);
                const tlvBytes = (0, ndef_codec_1.hexToBytes)(cmd.payload.tlvHex);
                const writeRes = await adapter.writeAndVerifyNdef({
                    transportId: targetDevice.transportId,
                    expectedUrl: safeUrl,
                    tlvBytes,
                    allowOverwrite: Boolean(cmd.payload?.allowOverwrite) || cmd.operation === "REWRITE",
                });
                await this.reportResult(creds, cmd.commandId, {
                    outcome: writeRes.readbackVerified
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
            }
            else if (cmd.operation === "FORMAT") {
                await adapter.formatCard(targetDevice.transportId);
                await this.reportResult(creds, cmd.commandId, {
                    outcome: "SUCCEEDED",
                    adapterType: adapter.adapterType,
                    adapterVersion: adapter.adapterVersion,
                    deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
                    isSimulated: adapter.isSimulated,
                    message: "Card formatted as blank NDEF TLV.",
                });
            }
            else if (cmd.operation === "RESET") {
                await adapter.resetDevice(targetDevice.transportId);
                await this.reportResult(creds, cmd.commandId, {
                    outcome: "SUCCEEDED",
                    adapterType: adapter.adapterType,
                    adapterVersion: adapter.adapterVersion,
                    deviceModel: `${targetDevice.manufacturer} ${targetDevice.model}`,
                    message: "Device reset completed.",
                });
            }
            else {
                await this.reportResult(creds, cmd.commandId, {
                    outcome: "FAILED",
                    errorCode: "DEVICE_UNSUPPORTED",
                    message: `Unsupported operation: ${cmd.operation}`,
                });
            }
        }
        catch (err) {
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
    async reportResult(creds, commandId, payload) {
        await fetch(`${creds.serverBaseUrl}/api/celeyou/connect-agent/commands/${commandId}/result`, {
            method: "POST",
            signal: AbortSignal.timeout(this.requestTimeoutMs),
            headers: this.authHeaders(creds),
            body: JSON.stringify(payload),
        });
    }
    start(appVersion = "1.0.0") {
        if (this.running)
            return;
        this.running = true;
        const loop = async () => {
            if (!this.running)
                return;
            try {
                await this.tickOnce(appVersion);
            }
            catch (err) {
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
}
exports.CeleYouConnectAgent = CeleYouConnectAgent;
