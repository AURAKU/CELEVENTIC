/**
 * Short-lived TURN REST credentials (coturn static-auth-secret style).
 * Long-lived TURN usernames and passwords must never be copied to browsers.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export const CELEME_TURN_TTL_SECONDS = 3600;

export type CeleMeTurnRestCredential = {
  username: string;
  credential: string;
  expiresAt: number;
};

export function mintCeleMeTurnRestCredential(input: {
  secret: string;
  actorUserId: string;
  ttlSeconds?: number;
  nowMs?: number;
}): CeleMeTurnRestCredential {
  const secret = input.secret.trim();
  const actorUserId = input.actorUserId.trim();
  if (!secret) throw new Error("TURN REST secret is required.");
  if (!actorUserId) throw new Error("TURN credential requires an authenticated user.");
  const ttl = Math.max(60, Math.min(6 * 3600, Math.floor(input.ttlSeconds ?? CELEME_TURN_TTL_SECONDS)));
  const expiresAt = Math.floor((input.nowMs ?? Date.now()) / 1000) + ttl;
  const username = `${expiresAt}:${actorUserId}`;
  const credential = createHmac("sha1", secret).update(username).digest("base64");
  return { username, credential, expiresAt };
}

export function verifyCeleMeTurnRestCredential(input: {
  secret: string;
  username: string;
  credential: string;
  nowMs?: number;
}): boolean {
  const expiry = Number(input.username.split(":")[0]);
  if (!Number.isFinite(expiry)) return false;
  if (expiry * 1000 <= (input.nowMs ?? Date.now())) return false;
  const expected = createHmac("sha1", input.secret.trim()).update(input.username).digest("base64");
  const left = Buffer.from(expected);
  const right = Buffer.from(input.credential);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
