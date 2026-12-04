"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsbSerialNfcAdapter = void 0;
const node_os_1 = __importDefault(require("node:os"));
const SERIAL_UNKNOWN_CAPS = {
    discover: "SUPPORTED",
    connect: "UNKNOWN",
    disconnect: "SUPPORTED",
    deviceInfo: "SUPPORTED",
    detectCardPresence: "UNKNOWN",
    detectCardRemoval: "UNKNOWN",
    identifyChip: "UNKNOWN",
    readUid: "UNKNOWN",
    readMemoryInfo: "UNSUPPORTED",
    readNdef: "UNSUPPORTED",
    writeNdef: "UNSUPPORTED",
    verifyNdef: "UNSUPPORTED",
    formatCard: "UNSUPPORTED",
    lockCard: "UNSUPPORTED",
    cancel: "UNSUPPORTED",
    reset: "UNSUPPORTED",
    diagnostics: "SUPPORTED",
};
/**
 * Adapter C: USB Serial NFC/RFID bridge with pluggable documented manufacturer protocols.
 * Never transmits undocumented write bytes over unknown serial ports.
 */
class UsbSerialNfcAdapter {
    adapterType = "usb-serial";
    adapterVersion = "1.0.0";
    isSimulated = false;
    handlers = [];
    serialAvailable = false;
    checked = false;
    runtimeMessage = "USB Serial adapter initialized.";
    lastPorts = [];
    registerProtocolHandler(handler) {
        this.handlers.push(handler);
    }
    loadSerialPort() {
        if (this.checked && !this.serialAvailable)
            return null;
        this.checked = true;
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const mod = require("serialport");
            this.serialAvailable = true;
            this.runtimeMessage = "serialport runtime available.";
            return mod;
        }
        catch (err) {
            this.serialAvailable = false;
            this.runtimeMessage =
                err instanceof Error
                    ? `serialport optional binding not installed (${err.message}).`
                    : "serialport unavailable.";
            return null;
        }
    }
    async discoverDevices() {
        const sp = this.loadSerialPort();
        if (!sp) {
            this.lastPorts = [];
            return [];
        }
        const ports = await sp.SerialPort.list();
        const out = [];
        for (const port of ports) {
            if (!port.vendorId)
                continue; // Ignore virtual non-USB tty devices
            const handler = this.handlers.find((h) => h.matchesPort(port));
            out.push({
                transportId: port.path,
                adapterType: "usb-serial",
                adapterVersion: this.adapterVersion,
                manufacturer: port.manufacturer ?? "USB Serial Device",
                model: handler ? `${handler.protocolId} Serial Writer` : `Serial Port (${port.path})`,
                vendorId: port.vendorId?.toLowerCase() ?? null,
                productId: port.productId?.toLowerCase() ?? null,
                serialNumber: port.serialNumber ?? null,
                connectionProtocol: handler ? `USB Serial (${handler.protocolId})` : "USB Serial (Unverified)",
                compatibilityStatus: handler ? "PARTIALLY_SUPPORTED" : "UNTESTED",
                capabilities: handler
                    ? {
                        ...SERIAL_UNKNOWN_CAPS,
                        connect: "SUPPORTED",
                        readUid: "SUPPORTED",
                        readNdef: "SUPPORTED",
                        writeNdef: "SUPPORTED",
                        verifyNdef: "SUPPORTED",
                    }
                    : { ...SERIAL_UNKNOWN_CAPS },
                isSimulated: false,
                driverGuidance: handler
                    ? `Matched documented serial protocol ${handler.protocolId}.`
                    : "Unknown serial device: requires documented manufacturer serial protocol plugin before write commands are permitted.",
            });
        }
        this.lastPorts = out;
        return out;
    }
    async connectDevice(transportId) {
        if (!this.lastPorts.some((p) => p.transportId === transportId)) {
            throw new Error(`DEVICE_NOT_FOUND: Serial device ${transportId} not found.`);
        }
    }
    async disconnectDevice() { }
    async getDeviceCapabilities(transportId) {
        return (this.lastPorts.find((p) => p.transportId === transportId)?.capabilities ?? {
            ...SERIAL_UNKNOWN_CAPS,
        });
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
        const dev = this.lastPorts.find((d) => d.transportId === transportId);
        const handler = dev
            ? this.handlers.find((h) => h.matchesPort({
                vendorId: dev.vendorId ?? undefined,
                productId: dev.productId ?? undefined,
                manufacturer: dev.manufacturer,
            }))
            : undefined;
        if (!handler) {
            throw new Error("SDK_REQUIRED: No documented manufacturer serial protocol handler registered for this port.");
        }
        return handler.readNdef(transportId);
    }
    async writeAndVerifyNdef(input) {
        const dev = this.lastPorts.find((d) => d.transportId === input.transportId);
        const handler = dev
            ? this.handlers.find((h) => h.matchesPort({
                vendorId: dev.vendorId ?? undefined,
                productId: dev.productId ?? undefined,
                manufacturer: dev.manufacturer,
            }))
            : undefined;
        if (!handler) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: "DEVICE_UNSUPPORTED",
                message: "Unknown serial port: refused to emit undocumented write frames.",
            };
        }
        return handler.writeAndVerifyNdef({
            portPath: input.transportId,
            expectedUrl: input.expectedUrl,
            tlvBytes: input.tlvBytes,
        });
    }
    async formatCard() {
        throw new Error("DEVICE_UNSUPPORTED: Formatting not implemented for generic USB serial ports.");
    }
    async lockCard() {
        throw new Error("DEVICE_UNSUPPORTED: Locking not implemented for generic USB serial ports.");
    }
    async cancelOperation() { }
    async resetDevice() { }
    async getDiagnostics() {
        this.loadSerialPort();
        return {
            adapterType: "usb-serial",
            adapterVersion: this.adapterVersion,
            transportAvailable: this.serialAvailable,
            runtimeMessage: this.runtimeMessage,
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: this.lastPorts.length,
            warnings: this.serialAvailable ? [] : [this.runtimeMessage],
            driverRequirements: "FTDI/CP210x/CH340 USB-UART driver + documented serial protocol handler.",
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.UsbSerialNfcAdapter = UsbSerialNfcAdapter;
