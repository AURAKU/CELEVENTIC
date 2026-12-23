/**
 * Browser camera capability checks for CelePalm.
 * HTTPS/secure context is required. Default Camera apps do not recognize CelePalm.
 */

export type CelePalmCameraCapability = {
  secureContext: boolean;
  mediaDevices: boolean;
  getUserMedia: boolean;
  supported: boolean;
  reason:
    | "OK"
    | "INSECURE_CONTEXT"
    | "MEDIADEVICES_UNAVAILABLE"
    | "GETUSERMEDIA_UNAVAILABLE"
    | "SSR";
  defaultCameraAppRecognizesCelePalm: false;
};

export function assessCelePalmCameraCapability(input: {
  isSecureContext?: boolean;
  hasMediaDevices?: boolean;
  hasGetUserMedia?: boolean;
  isBrowser?: boolean;
}): CelePalmCameraCapability {
  if (input.isBrowser === false) {
    return {
      secureContext: false,
      mediaDevices: false,
      getUserMedia: false,
      supported: false,
      reason: "SSR",
      defaultCameraAppRecognizesCelePalm: false,
    };
  }
  const secureContext = Boolean(input.isSecureContext);
  const mediaDevices = Boolean(input.hasMediaDevices);
  const getUserMedia = Boolean(input.hasGetUserMedia);
  if (!secureContext) {
    return {
      secureContext,
      mediaDevices,
      getUserMedia,
      supported: false,
      reason: "INSECURE_CONTEXT",
      defaultCameraAppRecognizesCelePalm: false,
    };
  }
  if (!mediaDevices) {
    return {
      secureContext,
      mediaDevices,
      getUserMedia,
      supported: false,
      reason: "MEDIADEVICES_UNAVAILABLE",
      defaultCameraAppRecognizesCelePalm: false,
    };
  }
  if (!getUserMedia) {
    return {
      secureContext,
      mediaDevices,
      getUserMedia,
      supported: false,
      reason: "GETUSERMEDIA_UNAVAILABLE",
      defaultCameraAppRecognizesCelePalm: false,
    };
  }
  return {
    secureContext: true,
    mediaDevices: true,
    getUserMedia: true,
    supported: true,
    reason: "OK",
    defaultCameraAppRecognizesCelePalm: false,
  };
}

export function readBrowserCelePalmCameraCapability(): CelePalmCameraCapability {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return assessCelePalmCameraCapability({ isBrowser: false });
  }
  return assessCelePalmCameraCapability({
    isBrowser: true,
    isSecureContext: window.isSecureContext,
    hasMediaDevices: Boolean(navigator.mediaDevices),
    hasGetUserMedia: Boolean(navigator.mediaDevices?.getUserMedia),
  });
}

export function preferredCelePalmFacingMode(): "environment" {
  return "environment";
}

export function celePalmCameraConstraints(facingMode: "user" | "environment"): MediaTrackConstraints {
  return {
    facingMode: { ideal: facingMode },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  };
}
