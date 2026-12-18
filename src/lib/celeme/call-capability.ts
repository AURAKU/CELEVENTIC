/**
 * CeleMe calling capability.
 * 1:1 signaling can run with host ICE candidates when enabled.
 * Cross-network media needs TURN. Group media needs an SFU.
 * Signaling is never treated as a connected call. E2EE is not claimed.
 * Browser ICE servers receive STUN and short-lived TURN REST credentials only.
 */

import { mintCeleMeTurnRestCredential } from "@/lib/celeme/turn-credentials";

export type CeleMeIceServer = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export type CeleMeCallEnv = {
  CELEME_CALLS_ENABLED?: string;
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
  reason:
    | "CM4_INFRASTRUCTURE_REQUIRED"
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

export function getCeleMeCallCapability(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env,
  options: CeleMeCallCapabilityOptions = {}
): CeleMeCallCapability {
  const stun = splitUrls(env.CELEME_STUN_URLS);
  const turn = splitUrls(env.CELEME_TURN_URLS);
  const sfu = Boolean(env.CELEME_SFU_URL?.trim());
  const enabled = env.CELEME_CALLS_ENABLED === "true";
  const restSecret = env.CELEME_TURN_REST_SECRET?.trim() ?? "";
  const longLivedConfigured = Boolean(
    env.CELEME_TURN_USERNAME?.trim() || env.CELEME_TURN_CREDENTIAL?.trim()
  );
  const turnConfigured = turn.length > 0;
  const actorUserId = options.actorUserId?.trim() ?? "";

  let turnBrowserCredentials: CeleMeCallCapability["turnBrowserCredentials"] = "none";
  const iceServers: CeleMeIceServer[] = stun.map((urls) => ({ urls }));

  if (enabled && turnConfigured && restSecret && actorUserId) {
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
  } else if (enabled && (turnConfigured || longLivedConfigured)) {
    turnBrowserCredentials = "withheld_long_lived";
  }

  const oneToOneAvailable = enabled;
  const groupAvailable = enabled && sfu;
  const available = oneToOneAvailable;
  return {
    available,
    oneToOneAvailable,
    groupAvailable,
    reason: !enabled
      ? "CM4_INFRASTRUCTURE_REQUIRED"
      : turnConfigured && sfu
        ? "READY_FOR_DEVICE_ACCEPTANCE"
        : "READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE",
    iceServers: available ? iceServers : [],
    turnConfigured,
    turnBrowserCredentials: available ? turnBrowserCredentials : "none",
    sfuConfigured: sfu,
    e2eeClaimed: false,
  };
}
