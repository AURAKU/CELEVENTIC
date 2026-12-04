"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NativeUsbInspectionAdapter = void 0;
const node_os_1 = __importDefault(require("node:os"));
const NATIVE_DISCOVERY_CAPS = {
    discover: "SUPPORTED",
    connect: "UNAVAILABLE",
    disconnect: "SUPPORTED",
    deviceInfo: "SUPPORTED",
    detectCardPresence: "UNSUPPORTED",
    detectCardRemoval: "UNSUPPORTED",
    identifyChip: "UNSUPPORTED",
    readUid: "UNSUPPORTED",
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
 * Adapter D: Native USB Descriptor Enumeration (libusb) for non-destructive
 * USB device triage & interface inspection. Never sends blind vendor bulk/control writes.
 */
class NativeUsbInspectionAdapter {
    adapterType = "native-usb";
    adapterVersion = "1.0.0";
    isSimulated = false;
    usbAvailable = false;
    checked = false;
    runtimeMessage = "Native USB descriptor inspector ready.";
    lastDevices = [];
    loadLibUsb() {
        if (this.checked && !this.usbAvailable)
            return null;
        this.checked = true;
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const mod = require("usb");
            this.usbAvailable = true;
            this.runtimeMessage = "libusb enumeration available.";
            return mod;
        }
        catch (err) {
            this.usbAvailable = false;
            this.runtimeMessage =
                err instanceof Error
                    ? `Optional usb (libusb) binding not installed (${err.message}).`
                    : "libusb unavailable.";
            return null;
        }
    }
    async discoverDevices() {
        try {
            const usb = this.loadLibUsb();
            if (!usb) {
                this.lastDevices = [];
                return [];
            }
            const raw = usb.getDeviceList();
            const out = [];
            for (const dev of raw) {
                const vidNum = dev.deviceDescriptor.idVendor;
                const pidNum = dev.deviceDescriptor.idProduct;
                // Skip root hubs and Apple internal system buses
                if (vidNum === 0x05ac || vidNum === 0x0000)
                    continue;
                const vid = vidNum.toString(16).padStart(4, "0");
                const pid = pidNum.toString(16).padStart(4, "0");
                const classes = new Set();
                for (const ifaceGroup of dev.configDescriptor?.interfaces ?? []) {
                    for (const alt of ifaceGroup)
                        classes.add(alt.bInterfaceClass);
                }
                // Skip pure USB hubs (0x09), audio (0x01), video (0x0E), printers (0x07), mass storage (0x08)
                if (classes.has(0x09) && classes.size === 1)
                    continue;
                const isInteresting = classes.has(0x0b) || // CCID Smart Card
                    classes.has(0xff) || // Vendor-Specific
                    classes.has(0x03) || // HID (RFID keyboard wedge / vendor HID)
                    classes.has(0x02) || // CDC Serial
                    classes.has(0x0a) || // CDC Data
                    classes.size === 0;
                if (!isInteresting)
                    continue;
                let protocolLabel = `USB Class [${[...classes].map((c) => `0x${c.toString(16).padStart(2, "0")}`).join(", ")}]`;
                let compatibilityStatus = "UNTESTED";
                let driverGuidance = "Unverified external USB device detected via libusb descriptor triage; non-destructive discovery only.";
                if (classes.has(0x0b)) {
                    protocolLabel = "USB CCID Interface (0x0B)";
                    compatibilityStatus = "DRIVER_REQUIRED";
                    driverGuidance =
                        "Device exposes CCID smart card interface; verify via PC/SC adapter with OS CCID driver.";
                }
                else if (classes.has(0x03)) {
                    protocolLabel = "USB HID Interface (0x03)";
                    compatibilityStatus = "READ_ONLY";
                    driverGuidance =
                        "USB HID interface detected. Standard HID readers are read-only UID / keyboard-wedge unless backed by a verified bidirectional writer protocol.";
                }
                else if (classes.has(0x02) || classes.has(0x0a)) {
                    protocolLabel = "USB CDC/Serial Interface (0x02)";
                    compatibilityStatus = "SDK_REQUIRED";
                    driverGuidance =
                        "USB Serial interface detected; requires a documented manufacturer serial protocol plugin before writes are allowed.";
                }
                else if (classes.has(0xff)) {
                    protocolLabel = "Vendor USB Interface (0xFF)";
                    compatibilityStatus = "SDK_REQUIRED";
                    driverGuidance =
                        "Vendor-specific USB class requires documented manufacturer SDK plugin.";
                }
                out.push({
                    transportId: `usb://${dev.busNumber}:${dev.deviceAddress}:${vid}:${pid}`,
                    adapterType: "native-usb",
                    adapterVersion: this.adapterVersion,
                    manufacturer: `USB Vendor ${vid}`,
                    model: `${protocolLabel} (${vid}:${pid})`,
                    vendorId: vid,
                    productId: pid,
                    connectionProtocol: protocolLabel,
                    compatibilityStatus,
                    capabilities: { ...NATIVE_DISCOVERY_CAPS },
                    isSimulated: false,
                    driverGuidance,
                });
            }
            this.lastDevices = out;
            return out;
        }
        catch (err) {
            this.runtimeMessage =
                err instanceof Error ? `Native USB discovery failed: ${err.message}` : "Native USB error.";
            this.lastDevices = [];
            return [];
        }
    }
    async connectDevice() {
        throw new Error("DEVICE_UNSUPPORTED: Native USB inspection adapter is read-only triage.");
    }
    async disconnectDevice() { }
    async getDeviceCapabilities() {
        return { ...NATIVE_DISCOVERY_CAPS };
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
    async readNdef() {
        throw new Error("DEVICE_UNSUPPORTED: Use PC/SC or a verified Manufacturer SDK plugin.");
    }
    async writeAndVerifyNdef() {
        return {
            writeCommandIssued: false,
            readbackVerified: false,
            chipTechnology: "UNKNOWN",
            detectedCapacityBytes: null,
            observedPrimaryUri: null,
            errorCode: "SDK_REQUIRED",
            message: "Direct Native USB writes are blocked unless an approved SDK plugin handles the device.",
        };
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
        this.loadLibUsb();
        return {
            adapterType: "native-usb",
            adapterVersion: this.adapterVersion,
            transportAvailable: this.usbAvailable,
            runtimeMessage: this.runtimeMessage,
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: this.lastDevices.length,
            warnings: this.usbAvailable ? [] : [this.runtimeMessage],
            driverRequirements: "Optional libusb; Windows WinUSB/Zadig only for approved non-CCID SDK devices.",
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.NativeUsbInspectionAdapter = NativeUsbInspectionAdapter;
