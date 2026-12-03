/**
 * Adapter F: Browser Hardware APIs Runtime Detection.
 * Never assumes universal NFC writing support inside desktop browsers;
 * honestly distinguishes browser capability vs CeleYou Connect desktop bridge.
 */
export type BrowserHardwareCapabilities = {
  isSecureContext: boolean;
  webNfcAvailable: boolean;
  webUsbAvailable: boolean;
  webHidAvailable: boolean;
  webSerialAvailable: boolean;
  userAgentSummary: string;
  guidance: string;
};

export function detectBrowserHardwareCapabilities(): BrowserHardwareCapabilities {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      isSecureContext: false,
      webNfcAvailable: false,
      webUsbAvailable: false,
      webHidAvailable: false,
      webSerialAvailable: false,
      userAgentSummary: "Server Runtime",
      guidance: "Browser hardware APIs only exist in interactive HTTPS browser sessions.",
    };
  }

  const nav = navigator as unknown as {
    usb?: unknown;
    hid?: unknown;
    serial?: unknown;
    userAgent?: string;
  };
  const win = window as unknown as {
    NDEFReader?: unknown;
    isSecureContext?: boolean;
  };

  const webNfcAvailable = typeof win.NDEFReader === "function";
  const webUsbAvailable = Boolean(nav.usb);
  const webHidAvailable = Boolean(nav.hid);
  const webSerialAvailable = Boolean(nav.serial);
  const isSecureContext = Boolean(win.isSecureContext);

  const guidance = webNfcAvailable
    ? "Android Web NFC detected: suitable for smartphone NFC verification taps; use CeleYou Connect (PC/SC) for high-volume desktop encoding."
    : "Desktop/iOS browsers do not expose universal NDEF writing via Web NFC. Use CeleYou Connect desktop companion (PC/SC) for desktop USB hardware, or Manual Fallback with an NFC-capable smartphone.";

  return {
    isSecureContext,
    webNfcAvailable,
    webUsbAvailable,
    webHidAvailable,
    webSerialAvailable,
    userAgentSummary: (nav.userAgent ?? "Browser").slice(0, 120),
    guidance,
  };
}
