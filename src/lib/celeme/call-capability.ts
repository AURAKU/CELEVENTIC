/**
 * CeleMe calling capability.
 * 1:1 signaling can run with host ICE candidates when enabled.
 * Cross-network media needs TURN. Group media needs an SFU.
 * Signaling is never treated as a connected call. E2EE is not claimed.
 */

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
  sfuConfigured: boolean;
  e2eeClaimed: false;
};

function splitUrls(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getCeleMeCallCapability(
  env: CeleMeCallEnv | NodeJS.ProcessEnv = process.env
): CeleMeCallCapability {
  const stun = splitUrls(env.CELEME_STUN_URLS);
  const turn = splitUrls(env.CELEME_TURN_URLS);
  const sfu = Boolean(env.CELEME_SFU_URL?.trim());
  const enabled = env.CELEME_CALLS_ENABLED === "true";
  const turnConfigured = turn.length > 0;
  const iceServers: CeleMeIceServer[] = [
    ...stun.map((urls) => ({ urls })),
    ...turn.map((urls) => ({
      urls,
      username: env.CELEME_TURN_USERNAME?.trim() || undefined,
      credential: env.CELEME_TURN_CREDENTIAL?.trim() || undefined,
    })),
  ];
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
    sfuConfigured: sfu,
    e2eeClaimed: false,
  };
}
