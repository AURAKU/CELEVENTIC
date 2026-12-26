import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CELEPALM_ASSURANCE_LEVELS } from "@/lib/celepalm/assurance";

const ALGO = "aes-256-gcm";

export function isCelePalmCameraCredentialStorageEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.CELEPALM_CAMERA_CREDENTIALS_ENABLED === "0") return false;
  if (env.CELEPALM_CAMERA_CREDENTIALS_ENABLED === "1") return true;
  return isEcosystemFeatureEnabled("celepalmCameraCredentials", env);
}

function encryptionKey(env: Record<string, string | undefined> = process.env): Buffer {
  const secret = env.CELEPALM_CREDENTIAL_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return createHash("sha256").update(secret, "utf8").digest();
  }
  if (env.NODE_ENV === "production") {
    throw new Error("CELEPALM_CREDENTIAL_SECRET is required for camera credential storage in production.");
  }
  return createHash("sha256").update("celepalm-dev-credential-secret", "utf8").digest();
}

export function encryptCredentialPayload(
  payload: object,
  env: Record<string, string | undefined> = process.env
): string {
  const key = encryptionKey(env);
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const json = JSON.stringify(payload);
  const enc = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64url");
}

export function decryptCredentialPayload<T>(
  blob: string,
  env: Record<string, string | undefined> = process.env
): T {
  const key = encryptionKey(env);
  const raw = Buffer.from(blob, "base64url");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const json = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  return JSON.parse(json) as T;
}

export const CAMERA_CREDENTIAL_PROVIDER_ID = "camera-visible-palm-low";

export const CAMERA_CREDENTIAL_ASSURANCE = CELEPALM_ASSURANCE_LEVELS.VISIBLE_PALM_LOW;