"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ManufacturerSdkAdapter = void 0;
const node_os_1 = __importDefault(require("node:os"));
/**
 * Adapter E: Versioned plugin registry for proprietary manufacturer SDKs.
 */
class ManufacturerSdkAdapter {
    adapterType = "manufacturer-sdk";
    adapterVersion = "1.0.0";
    isSimulated = false;
    plugins = new Map();
    devicePluginMap = new Map();
    pluginDiagnostics = [];
    registerPlugin(plugin) {
        this.plugins.set(`${plugin.pluginId}@${plugin.pluginVersion}`, plugin);
    }
    listRegisteredPlugins() {
        return Array.from(this.plugins.values()).map((p) => ({
            pluginId: p.pluginId,
            pluginVersion: p.pluginVersion,
            manufacturer: p.manufacturer,
            supportedModels: [...p.supportedModels],
        }));
    }
    async discoverDevices() {
        this.devicePluginMap.clear();
        this.pluginDiagnostics = [];
        const out = [];
        for (const plugin of this.plugins.values()) {
            try {
                const init = await plugin.initialize();
                if (!init.available) {
                    this.pluginDiagnostics.push(`${plugin.pluginId}@${plugin.pluginVersion}: unavailable (${init.reason ?? "SDK missing"})`);
                    continue;
                }
                const devs = await plugin.discoverDevices();
                for (const d of devs) {
                    this.devicePluginMap.set(d.transportId, plugin);
                    out.push(d);
                }
            }
            catch (err) {
                this.pluginDiagnostics.push(`${plugin.pluginId}@${plugin.pluginVersion}: ${err instanceof Error ? err.message : "error"}`);
            }
        }
        return out;
    }
    async connectDevice(transportId) {
        if (!this.devicePluginMap.has(transportId)) {
            throw new Error("SDK_REQUIRED: No manufacturer SDK plugin claimed this device.");
        }
    }
    async disconnectDevice() { }
    async getDeviceCapabilities(transportId) {
        const plugin = this.devicePluginMap.get(transportId);
        if (!plugin) {
            throw new Error("SDK_REQUIRED");
        }
        return plugin.getCapabilities(transportId);
    }
    async detectCardPresence() {
        return { present: false };
    }
    async detectCardRemoval() {
        return { removed: true };
    }
    async readCardUid() {
        return null;
    }
    async readNdef(transportId) {
        const plugin = this.devicePluginMap.get(transportId);
        if (!plugin)
            throw new Error("SDK_REQUIRED: Manufacturer SDK plugin not active.");
        return plugin.readNdef(transportId);
    }
    async writeAndVerifyNdef(input) {
        const plugin = this.devicePluginMap.get(input.transportId);
        if (!plugin) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: "SDK_REQUIRED",
                message: "Manufacturer SDK plugin required for this proprietary device.",
            };
        }
        return plugin.writeAndVerifyNdef(input);
    }
    async formatCard() {
        throw new Error("SDK_REQUIRED");
    }
    async lockCard() {
        throw new Error("SDK_REQUIRED");
    }
    async cancelOperation() { }
    async resetDevice() { }
    async getDiagnostics() {
        return {
            adapterType: "manufacturer-sdk",
            adapterVersion: this.adapterVersion,
            transportAvailable: this.plugins.size > 0,
            runtimeMessage: this.plugins.size > 0
                ? `${this.plugins.size} manufacturer SDK plugin(s) registered.`
                : "No proprietary manufacturer SDK plugins loaded.",
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: this.devicePluginMap.size,
            warnings: [...this.pluginDiagnostics],
            driverRequirements: "Vendor-supplied SDK binary/library matching OS architecture.",
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.ManufacturerSdkAdapter = ManufacturerSdkAdapter;
