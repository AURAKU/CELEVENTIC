/**
 * CeleMe calling capability.
 * 1:1 signaling can run with host ICE candidates when enabled.
 * Cross-network media needs TURN. Group media needs an SFU.
 * Signaling is never treated as a connected call. E2EE is not claimed.
 * Browser ICE servers receive STUN and short-lived TURN REST credentials only.
 *
 * Founder Directive 13A: current customer release keeps calling
 * DEFERRED — NOT AVAILABLE TO CUSTOMERS. CELEME_CALLS_ENABLED alone is not
 * enough. Customer availability also requires
 * CELEME_CALLS_FOUNDER_ACTIVATION=APPROVED. Missing or invalid configuration
 * fails closed. Admin toggles cannot activate calling.
 */

import { mintCeleMeTurnRestCredential } from "@/lib/celeme/turn-credentials";

export type CeleMeIceServer = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export type CeleMeCallEnv = {
  CELEME_CALLS_ENABLED?: string;
  CELEME_CALLS_FOUNDER_ACTIVATION?: string;
  CELEME_STUN_URLS?: string;
  CELEME_TURN_URLS?: string;
  CELEME_TURN_USERNAME?: string;
  CELEME_TURN_CREDENTIAL?: string;
  CELEME_TURN_REST_SECRET?: string;
  CELEME_SFU_URL?: string;
};

export type CeleMeCallCapability = {
  available: boolean;
  oneToOneAvailable: boolean;
  groupAvailable: boolean;
  customerAvailable: boolean;
  classification: "DEFERRED — NOT AVAILABLE TO CUSTOMERS" | "FOUNDER_ACTIVATION_PENDING_DEVICE_ACCEPTANCE";
  reason:
    | "CM4_INFRASTRUCTURE_REQUIRED"
    | "DEFERRED_NOT_AVAILABLE_TO_CUSTOMERS"
    | "READY_FOR_DEVICE_ACCEPTANCE"
    | "READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE";
  iceServers: CeleMeIceServer[];
  turnConfigured: boolean;
  turnBrowserCredentials: "none" | "short_lived" | "withheld_long_lived";
  sfuConfigured: boolean;
  e2eeClaimed: false;
};

export type CeleMeCallCapabilityOptions = {
  actorUserId?: string;
  nowMs?: number;
};

function splitUrls(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isCeleMeCallingFounderActivated(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env
): boolean {
  return env.CELEME_CALLS_FOUNDER_ACTIVATION === "APPROVED";
}

export function getCeleMeCallCapability(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env,
  options: CeleMeCallCapabilityOptions = {}
): CeleMeCallCapability {
  const stun = splitUrls(env.CELEME_STUN_URLS);
  const turn = splitUrls(env.CELEME_TURN_URLS);
  const sfu = Boolean(env.CELEME_SFU_URL?.trim());
  const enabled = env.CELEME_CALLS_ENABLED === "true";
  const founderActivated = isCeleMeCallingFounderActivated(env);
  const customerGateOpen = enabled && founderActivated;
  const restSecret = env.CELEME_TURN_REST_SECRET?.trim() ?? "";
  const longLivedConfigured = Boolean(
    env.CELEME_TURN_USERNAME?.trim() || env.CELEME_TURN_CREDENTIAL?.trim()
  );
  const turnConfigured = turn.length > 0;
  const actorUserId = options.actorUserId?.trim() ?? "";

  let turnBrowserCredentials: CeleMeCallCapability["turnBrowserCredentials"] = "none";
  const iceServers: CeleMeIceServer[] = stun.map((urls) => ({ urls }));

  if (customerGateOpen && turnConfigured && restSecret && actorUserId) {
    const minted = mintCeleMeTurnRestCredential({
      secret: restSecret,
      actorUserId,
      nowMs: options.nowMs,
    });
    for (const urls of turn) {
      iceServers.push({
        urls,
        username: minted.username,
        credential: minted.credential,
      });
    }
    turnBrowserCredentials = "short_lived";
  } else if (customerGateOpen && (turnConfigured || longLivedConfigured)) {
    turnBrowserCredentials = "withheld_long_lived";
  }

  const oneToOneAvailable = customerGateOpen;
  const groupAvailable = customerGateOpen && sfu;
  const available = oneToOneAvailable;
  const reason: CeleMeCallCapability["reason"] = !enabled
    ? "CM4_INFRASTRUCTURE_REQUIRED"
    : !founderActivated
      ? "DEFERRED_NOT_AVAILABLE_TO_CUSTOMERS"
      : turnConfigured && sfu
        ? "READY_FOR_DEVICE_ACCEPTANCE"
        : "READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE";

  return {
    available,
    oneToOneAvailable,
    groupAvailable,
    customerAvailable: available,
    classification: available
      ? "FOUNDER_ACTIVATION_PENDING_DEVICE_ACCEPTANCE"
      : "DEFERRED — NOT AVAILABLE TO CUSTOMERS",
    reason,
    iceServers: available ? iceServers : [],
    turnConfigured,
    turnBrowserCredentials: available ? turnBrowserCredentials : "none",
    sfuConfigured: sfu,
    e2eeClaimed: false,
  };
}

export function getCeleMeCallingRegistry(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env
) {
  const capability = getCeleMeCallCapability(env);
  return {
    classification: "DEFERRED — NOT AVAILABLE TO CUSTOMERS" as const,
    customerAvailable: false,
    implementationPreserved: true,
    featureFlag: "CELEME_CALLS_ENABLED",
    founderActivationFlag: "CELEME_CALLS_FOUNDER_ACTIVATION",
    currentFlagEnabled: env.CELEME_CALLS_ENABLED === "true",
    founderActivationApproved: isCeleMeCallingFounderActivated(env),
    ordinaryAdminCanActivate: false,
    turnConfigured: capability.turnConfigured,
    sfuConfigured: capability.sfuConfigured,
    e2eeClaimed: false as const,
    implementationStatus: "PRESERVED",
    featureAvailability: "DEFERRED",
    providerConfigurationStatus: capability.turnConfigured ? "TURN_URLS_PRESENT" : "TURN_NOT_CONFIGURED",
    infrastructureDependencies: ["WebRTC", "signaling", "TURN", "SFU for group media"],
    technicalReadiness: "PARTIAL",
    securityReadiness: "PARTIAL — E2EE not claimed",
    testingReadiness: "ISOLATED SIGNALING ONLY",
    commercialReadiness: "NOT AVAILABLE TO CUSTOMERS",
    estimatedOperationalRequirements: [
      "Do not purchase or provision paid calling infrastructure for the current release",
      "TURN and SFU capacity remain future activation items",
      "Physical-device audio and video acceptance is still required before commercial use",
    ],
    outstandingBlockers: [
      "Founder approval",
      "Verified TURN/SFU infrastructure",
      "Security acceptance",
      "Physical-device audio and video transmission",
      "Performance acceptance",
      "Approved production release",
    ],
    activationRequirements: [
      "Founder approval",
      "Verified infrastructure",
      "Appropriate provider configuration",
      "Security acceptance",
      "Physical-device testing",
      "Actual audio and video transmission verification",
      "Performance acceptance",
      "Approved production release",
    ],
  };
}

export function requireCeleMeCallingCustomerAvailable(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env
): CeleMeCallCapability {
  const capability = getCeleMeCallCapability(env);
  if (!capability.available) {
    throw Object.assign(new Error("CeleMe calling is not available in this environment"), {
      code: capability.reason,
      httpStatus: 501,
    });
  }
  return capability;
}

export function shouldDeliverCeleMeCustomerRealtimeEvent(
  eventType: string,
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env
): boolean {
  if (eventType.startsWith("celeme.call.")) {
    return getCeleMeCallCapability(env).available;
  }
  return true;
}
