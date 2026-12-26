/**
 * Assignment 10 technology decisions.
 * These constants document evaluated options. They do not enable matching.
 */

export const CELEPALM_TECHNOLOGY_DECISION = {
  matchingEnabled: false,
  identificationEnabled: false,
  publicOneToManyEnabled: false,
  biometricPaymentAuthorizationEnabled: false,
  mediaPipeAdded: false,
  onnxRuntimeAdded: false,
  opencvAdded: false,
  commercialPalmSdkAdded: false,
  unlicensedModelAdded: false,
  customerBiometricsCollected: false,
  rgbEqualsPalmVein: false,
  handLandmarksAreIdentity: false,
  imageHashIsIdentity: false,
  imageSimilarityIsIdentity: false,
  defaultCameraAppRecognizesCelePalm: false,
  celePalmShareMatchingEnabled: false,
} as const;

export type CelePalmTechnologyOption = {
  id: string;
  role: string;
  decision: "adopted-guidance" | "evaluated-deferred" | "rejected-as-identity" | "blocked-unlicensed-or-unvalidated" | "existing-boundary";
  notes: string;
};

export const CELEPALM_TECHNOLOGY_OPTIONS: readonly CelePalmTechnologyOption[] = [
  {
    id: "mediadevices-getusermedia",
    role: "Cross-platform camera capture",
    decision: "adopted-guidance",
    notes:
      "W3C MediaDevices and getUserMedia are used for preview, rear-camera preference, and cleanup. Capture is not identity.",
  },
  {
    id: "mediapipe-hand-landmarker",
    role: "Hand presence and orientation guidance",
    decision: "evaluated-deferred",
    notes:
      "MediaPipe Hand Landmarker is Apache-2.0 and maintained, but it is not a palm-print matcher. Adding the WASM/model payload on this host was deferred. Landmarks would still not be identity evidence.",
  },
  {
    id: "opencv",
    role: "Image processing",
    decision: "evaluated-deferred",
    notes: "OpenCV can measure blur and lighting. It cannot validate a palm-print identity. Not added.",
  },
  {
    id: "onnx-runtime",
    role: "On-device or server inference",
    decision: "blocked-unlicensed-or-unvalidated",
    notes:
      "ONNX Runtime can execute a model. No approved, licensed, validated smartphone palm-print model is available without purchase or customer biometric collection.",
  },
  {
    id: "commercial-palm-print-sdk",
    role: "Validated smartphone palm-print matching",
    decision: "blocked-unlicensed-or-unvalidated",
    notes:
      "No independently validated smartphone palm-print SDK is configured. Innovatrics SFE Toolkit palm and PalmID Mobile Edge SDK are documented evaluation candidates only. Both require founder approval and a quote. Matching stays off.",
  },
  {
    id: "innovatrics-sfe-palm",
    role: "Documented smartphone/standard-camera palm-print evaluation candidate",
    decision: "blocked-unlicensed-or-unvalidated",
    notes:
      "Innovatrics SFE Toolkit 4.10.0 documents on-device palm 1:1 and 1:N. DOT Palm auto-capture is capture only. Independent palm-matching accuracy is UNVERIFIED. Not purchased. Public 1:N stays off.",
  },
  {
    id: "palmid-mobile-edge",
    role: "Documented smartphone RGB palmprint evaluation candidate",
    decision: "blocked-unlicensed-or-unvalidated",
    notes:
      "PalmID documents a Mobile Edge SDK for smartphone RGB cameras and palmprint-only phone matching. Independent accuracy is UNVERIFIED. Default matching is vendor cloud. Not purchased.",
  },
  {
    id: "commercial-palm-vein-sdk",
    role: "Secure terminal palm-vein matching",
    decision: "blocked-unlicensed-or-unvalidated",
    notes: "Palm-vein readers and SDKs require hardware procurement. RGB cameras are not palm-vein sensors. Fujitsu PalmSecure and Keyo are dedicated-hardware paths.",
  },
  {
    id: "pad-liveness",
    role: "Presentation-attack detection",
    decision: "evaluated-deferred",
    notes: "Genuine PAD requires an approved SDK and hardware. Software heuristics are not PAD.",
  },
  {
    id: "existing-provider-interfaces",
    role: "CelePalm matcher and adapters",
    decision: "existing-boundary",
    notes: "Assignment 09 matcher, provider adapters, and hardware adapter remain fail-closed.",
  },
  {
    id: "celepalm-share-sessions",
    role: "Owner-authorized guest profile sharing",
    decision: "existing-boundary",
    notes:
      "Short-lived SESSION_BOUND_VERIFICATION sessions, consent, revocation, and QR/NFC fallback are implemented. VERIFIED_MATCH stays unreachable until a licensed, evaluated matcher is configured.",
  },
  {
    id: "canvas-quality-heuristics",
    role: "Lighting, blur, and motion guidance",
    decision: "adopted-guidance",
    notes:
      "Luminance, Laplacian-style sharpness, and frame-delta motion guide capture quality. They never identify a person.",
  },
] as const;

export function celepalmValidatedSmartphoneMatcherAvailable(): false {
  return false;
}
