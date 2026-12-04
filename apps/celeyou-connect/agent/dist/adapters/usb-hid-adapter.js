"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsbHidNfcAdapter = void 0;
exports.classifyHidDevice = classifyHidDevice;
const node_os_1 = __importDefault(require("node:os"));
const KNOWN_HID_PROFILES = [
    {
        vendorId: "ffff",
        productId: "0035",
        manufacturer: "Generic",
        model: "13.56 MHz HID Keyboard Wedge Reader",
        profileKind: "KEYBOARD_WEDGE",
        connectionProtocol: "USB HID Keyboard Emulation (0x03)",
        driverGuidance: "Keyboard-emulation device outputs UID string only; cannot write NDEF.",
        knownChipCompatibility: ["13.56 MHz UID Read-Only (No NDEF write)"],
        missingDriversOrSdks: ["Not applicable (keyboard emulation only — PC/SC CCID writer required for NDEF)"],
    },
    {
        vendorId: "08ff",
        productId: "0009",
        manufacturer: "Generic",
        model: "125 kHz EM4100 HID Reader",
        profileKind: "READ_ONLY_UID",
        connectionProtocol: "USB HID 125 kHz LF (0x03)",
        driverGuidance: "125 kHz LF RFID reader is incompatible with smartphone NFC URLs.",
        knownChipCompatibility: ["EM4100", "TK4100 (125 kHz LF only — incompatible with smartphone NFC)"],
        missingDriversOrSdks: ["Incompatible hardware frequency; 13.56 MHz PC/SC CCID writer required"],
    },
    {
        vendorId: "0416",
        productId: "8020",
        manufacturer: "Nuvoton / Generic",
        model: "HID Multi-Frequency RFID Reader/Copier",
        profileKind: "PROPRIETARY_VENDOR_HID",
        connectionProtocol: "USB HID Vendor 64-byte Interrupt IN/OUT (0x03, Non-CCID)",
        driverGuidance: "macOS AppleUserUSBHostHIDDevice active, but device exposes NO PC/SC CCID interface and uses a proprietary 64-byte vendor HID frame protocol. Cannot write or verify smartphone-compatible NTAG213/215/216 NDEF URLs without a manufacturer SDK.",
        knownChipCompatibility: [
            "125 kHz LF / Legacy ID (EM4100, T5557, EM4305, HitagS, FDX-A/B) & IC via vendor Windows utility",
            "NOT verified for ISO/IEC 14443-4 or NFC Forum Type 2 (NTAG213/215/216) NDEF URL encoding",
        ],
        missingDriversOrSdks: [
            "Missing PC/SC CCID interface (pcsctest reports 0 readers)",
            "Missing proprietary manufacturer macOS HID SDK / protocol plugin",
            "Recommended hardware for CeleYou NDEF production: ACS ACR1252U (072f:223b) or ACS ACR122U (072f:2200)",
        ],
    },
];
function classifyHidDevice(vendorIdHex, productIdHex) {
    const vid = vendorIdHex.toLowerCase().padStart(4, "0");
    const pid = productIdHex.toLowerCase().padStart(4, "0");
    const matched = KNOWN_HID_PROFILES.find((p) => p.vendorId === vid && p.productId === pid);
    if (!matched) {
        return {
            profileKind: "UNKNOWN_HID",
            manufacturer: `USB Vendor ${vid}`,
            model: `HID Device (${vid}:${pid})`,
            connectionProtocol: "USB HID (Unverified)",
            compatibilityStatus: "UNTESTED",
            driverGuidance: "Unknown USB HID device: non-destructive discovery only. Do not send write commands without documented protocol.",
            knownChipCompatibility: ["Unknown (unverified device)"],
            missingDriversOrSdks: ["Documented manufacturer HID protocol or SDK required"],
            capabilities: {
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
            },
        };
    }
    if (matched.profileKind === "PROPRIETARY_VENDOR_HID") {
        return {
            profileKind: matched.profileKind,
            manufacturer: matched.manufacturer,
            model: matched.model,
            connectionProtocol: matched.connectionProtocol ?? "USB HID Vendor Frame (0x03)",
            compatibilityStatus: "SDK_REQUIRED",
            driverGuidance: matched.driverGuidance ?? "",
            knownChipCompatibility: matched.knownChipCompatibility ?? [],
            missingDriversOrSdks: matched.missingDriversOrSdks ?? [],
            capabilities: {
                discover: "SUPPORTED",
                connect: "UNSUPPORTED",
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
            },
        };
    }
    const isWriter = matched.profileKind === "HID_WRITER" || matched.profileKind === "BIDIRECTIONAL_HID";
    return {
        profileKind: matched.profileKind,
        manufacturer: matched.manufacturer,
        model: matched.model,
        connectionProtocol: matched.connectionProtocol ?? `USB HID (${matched.profileKind})`,
        compatibilityStatus: isWriter ? "PARTIALLY_SUPPORTED" : "READ_ONLY",
        driverGuidance: matched.driverGuidance ?? "",
        knownChipCompatibility: matched.knownChipCompatibility ?? [],
        missingDriversOrSdks: matched.missingDriversOrSdks ?? [],
        capabilities: {
            discover: "SUPPORTED",
            connect: "SUPPORTED",
            disconnect: "SUPPORTED",
            deviceInfo: "SUPPORTED",
            detectCardPresence: "SUPPORTED",
            detectCardRemoval: "UNSUPPORTED",
            identifyChip: "UNSUPPORTED",
            readUid: "SUPPORTED",
            readMemoryInfo: "UNSUPPORTED",
            readNdef: isWriter ? "SUPPORTED" : "UNSUPPORTED",
            writeNdef: matched.profileKind === "HID_WRITER" ? "SUPPORTED" : "UNSUPPORTED",
            verifyNdef: isWriter ? "SUPPORTED" : "UNSUPPORTED",
            formatCard: "UNSUPPORTED",
            lockCard: "UNSUPPORTED",
            cancel: "UNSUPPORTED",
            reset: "UNSUPPORTED",
            diagnostics: "SUPPORTED",
        },
    };
}
class UsbHidNfcAdapter {
    adapterType = "usb-hid";
    adapterVersion = "1.0.0";
    isSimulated = false;
    runtimeMessage = "USB HID initialized.";
    hidBindingAvailable = false;
    initChecked = false;
    cachedDescriptors = [];
    osPathByTransportId = new Map();
    loadNodeHid() {
        if (this.initChecked && !this.hidBindingAvailable)
            return null;
        this.initChecked = true;
        try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const mod = require("node-hid");
            this.hidBindingAvailable = true;
            this.runtimeMessage = "node-hid runtime available.";
            return mod;
        }
        catch (err) {
            this.hidBindingAvailable = false;
            this.runtimeMessage =
                err instanceof Error
                    ? `node-hid optional native binding not installed (${err.message}).`
                    : "node-hid unavailable.";
            return null;
        }
    }
    async discoverDevices() {
        const hid = this.loadNodeHid();
        if (!hid) {
            this.cachedDescriptors = [];
            return [];
        }
        const raw = hid.devices();
        const out = [];
        const seenTransport = new Set();
        this.osPathByTransportId.clear();
        for (const dev of raw) {
            const vid = dev.vendorId.toString(16).padStart(4, "0");
            const pid = dev.productId.toString(16).padStart(4, "0");
            // Ignore built-in Apple / system internal HID endpoints
            if (vid === "05ac" || vid === "0000")
                continue;
            // Inspect known smart-card/RFID signatures, vendor-defined HID pages, or external HID keyboard/card-reader endpoints
            const known = KNOWN_HID_PROFILES.some((k) => k.vendorId === vid && k.productId === pid);
            const labelText = `${dev.manufacturer ?? ""} ${dev.product ?? ""}`.toLowerCase();
            const looksLikeReader = /rfid|nfc|reader|smart\s*card|prox|hid|mifare|ntag|ic|id|em|acr|omnikey|identiv|sycreader|chafon/.test(labelText);
            if (!known && (dev.usagePage ?? 0) < 0xff00 && !looksLikeReader)
                continue;
            const classified = classifyHidDevice(vid, pid);
            const serialClean = (dev.serialNumber ?? "").trim();
            const stableTransportId = `hid://${vid}:${pid}:${serialClean || `iface-${dev.interface ?? 0}`}`;
            if (seenTransport.has(stableTransportId))
                continue;
            seenTransport.add(stableTransportId);
            if (dev.path)
                this.osPathByTransportId.set(stableTransportId, dev.path);
            const osMfr = (dev.manufacturer ?? "").trim();
            const osProd = (dev.product ?? "").trim();
            const displayMfr = classified.profileKind !== "UNKNOWN_HID"
                ? classified.manufacturer
                : osMfr || classified.manufacturer;
            const displayModel = classified.profileKind !== "UNKNOWN_HID"
                ? osProd && !classified.model.toLowerCase().includes(osProd.toLowerCase())
                    ? `${classified.model} (${osProd})`
                    : classified.model
                : osProd || classified.model;
            out.push({
                transportId: stableTransportId,
                adapterType: "usb-hid",
                adapterVersion: this.adapterVersion,
                manufacturer: displayMfr,
                model: displayModel,
                vendorId: vid,
                productId: pid,
                serialNumber: serialClean || null,
                connectionProtocol: classified.connectionProtocol,
                compatibilityStatus: classified.compatibilityStatus,
                capabilities: classified.capabilities,
                isSimulated: false,
                driverGuidance: classified.driverGuidance,
                diagnostics: {
                    driverStatus: node_os_1.default.platform() === "darwin"
                        ? "macOS AppleUserUSBHostHIDDevice active (HID transport attached; no PC/SC CCID driver)"
                        : "OS USB HID interface attached",
                    interfaces: [
                        `USB HID Class 0x03 (interface ${dev.interface ?? 0}, usagePage 0x${(dev.usagePage ?? 0).toString(16)}${dev.usage !== undefined ? `, usage 0x${dev.usage.toString(16)}` : ""})`,
                    ],
                    supportedProtocols: [classified.connectionProtocol],
                    compatibleAdapters: classified.profileKind === "PROPRIETARY_VENDOR_HID"
                        ? ["usb-hid (discovery only)", "manufacturer-sdk (required — missing)", "pcsc (incompatible)"]
                        : ["usb-hid (read-only)", "pcsc (incompatible)"],
                    knownChipCompatibility: classified.knownChipCompatibility,
                    missingDriversOrSdks: classified.missingDriversOrSdks,
                },
            });
        }
        this.cachedDescriptors = out;
        return out;
    }
    async connectDevice(transportId) {
        if (!this.cachedDescriptors.some((d) => d.transportId === transportId)) {
            throw new Error(`DEVICE_NOT_FOUND: USB HID device ${transportId} not found.`);
        }
    }
    async disconnectDevice() { }
    async getDeviceCapabilities(transportId) {
        const dev = this.cachedDescriptors.find((d) => d.transportId === transportId);
        if (dev)
            return dev.capabilities;
        return classifyHidDevice("0000", "0000").capabilities;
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
        throw new Error("DEVICE_UNSUPPORTED: Standard HID keyboard/UID readers cannot read raw NDEF memory.");
    }
    async writeAndVerifyNdef() {
        return {
            writeCommandIssued: false,
            readbackVerified: false,
            chipTechnology: "UNKNOWN",
            detectedCapacityBytes: null,
            observedPrimaryUri: null,
            errorCode: "DEVICE_READ_ONLY",
            message: "USB HID keyboard-emulation / read-only readers cannot write NDEF URLs. Use a verified PC/SC CCID writer.",
        };
    }
    async formatCard() {
        throw new Error("DEVICE_READ_ONLY: USB HID adapter does not support NDEF formatting.");
    }
    async lockCard() {
        throw new Error("DEVICE_READ_ONLY: USB HID adapter does not support locking.");
    }
    async cancelOperation() { }
    async resetDevice() { }
    async getDiagnostics() {
        this.loadNodeHid();
        return {
            adapterType: "usb-hid",
            adapterVersion: this.adapterVersion,
            transportAvailable: this.hidBindingAvailable,
            runtimeMessage: this.runtimeMessage,
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: this.cachedDescriptors.length,
            warnings: this.hidBindingAvailable ? [] : [this.runtimeMessage],
            driverRequirements: "Optional node-hid native module; keyboard-wedge devices remain read-only.",
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.UsbHidNfcAdapter = UsbHidNfcAdapter;
