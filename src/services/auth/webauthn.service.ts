/**
 * Passkey / WebAuthn service.
 * Stores public credential material only. Challenges are single-use and expire.
 */

import { createHash, randomBytes } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import { recordSecurityAuditEvent } from "@/lib/authorization/audit";
import { rememberTrustedDevice } from "@/lib/authorization/devices";
import { loadAuthorizationPolicy } from "@/lib/authorization/policy";
import {
  assertExpectedOrigin,
  getWebAuthnRelyingParty,
} from "@/lib/webauthn/relying-party";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const LOGIN_TICKET_TTL_MS = 2 * 60 * 1000;

function bytesToBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function hashTicket(raw: string): string {
  return createHash("sha256").update(`passkey-ticket:${raw}`).digest("hex");
}

async function storeChallenge(input: {
  userId?: string | null;
  challenge: string;
  purpose: string;
  rpId: string;
  origin: string;
  bindingHash?: string | null;
}) {
  await prisma.webAuthnChallenge.create({
    data: {
      userId: input.userId ?? null,
      challenge: input.challenge,
      purpose: input.purpose,
      rpId: input.rpId,
      origin: input.origin,
      bindingHash: input.bindingHash ?? null,
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    },
  });
}

async function consumeChallenge(input: {
  challenge: string;
  purpose: string;
  userId?: string | null;
  bindingHash?: string | null;
}) {
  const row = await prisma.webAuthnChallenge.findUnique({ where: { challenge: input.challenge } });
  if (!row) throw new Error("Unknown WebAuthn challenge.");
  if (row.purpose !== input.purpose) throw new Error("WebAuthn challenge purpose mismatch.");
  if (row.consumedAt) throw new Error("WebAuthn challenge has already been used.");
  if (row.expiresAt.getTime() <= Date.now()) throw new Error("WebAuthn challenge has expired.");
  if (input.userId && row.userId && row.userId !== input.userId) {
    throw new Error("WebAuthn challenge does not belong to this user.");
  }
  if ((input.bindingHash ?? null) !== (row.bindingHash ?? null)) {
    throw new Error("WebAuthn challenge is not bound to this transaction.");
  }
  const updated = await prisma.webAuthnChallenge.updateMany({
    where: { id: row.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (updated.count !== 1) throw new Error("WebAuthn challenge has already been used.");
  return row;
}

function credentialFromRow(row: {
  id: string;
  publicKey: Buffer | Uint8Array;
  counter: number;
  transports: unknown;
}) {
  return {
    id: row.id,
    publicKey: new Uint8Array(row.publicKey),
    counter: row.counter,
    transports: Array.isArray(row.transports) ? (row.transports as string[]) : undefined,
  };
}

export async function listPasskeys(userId: string, page = 1, limit = 20) {
  const where = { userId, revokedAt: null };
  const [total, items] = await Promise.all([
    prisma.webAuthnCredential.count({ where }),
    prisma.webAuthnCredential.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        nickname: true,
        deviceType: true,
        backedUp: true,
        createdAt: true,
        lastUsedAt: true,
      },
    }),
  ]);
  return { total, items };
}

export async function beginPasskeyRegistration(userId: string, origin: string) {
  const rp = getWebAuthnRelyingParty();
  assertExpectedOrigin(origin, rp);
  if (!rp.enrollmentEnabled) {
    throw new Error("Passkey enrollment is not enabled for this relying party.");
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) throw new Error("Account not found.");
  const existing = await prisma.webAuthnCredential.findMany({
    where: { userId, revokedAt: null },
    select: { id: true, transports: true },
  });
  const policy = await loadAuthorizationPolicy();
  const options = await generateRegistrationOptions({
    rpName: rp.rpName,
    rpID: rp.rpID,
    userName: user.email ?? user.id,
    userDisplayName: user.name,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: policy.requireUserVerification ? "required" : "preferred",
    },
    excludeCredentials: existing.map((row) => ({
      id: row.id,
      transports: Array.isArray(row.transports) ? (row.transports as never) : undefined,
    })),
  });
  await storeChallenge({
    userId,
    challenge: options.challenge,
    purpose: "register",
    rpId: rp.rpID,
    origin,
  });
  return options;
}

export async function finishPasskeyRegistration(input: {
  userId: string;
  origin: string;
  nickname?: string;
  response: RegistrationResponseJSON;
  expectedChallenge: string;
}) {
  const rp = getWebAuthnRelyingParty();
  assertExpectedOrigin(input.origin, rp);
  await consumeChallenge({
    challenge: input.expectedChallenge,
    purpose: "register",
    userId: input.userId,
  });
  const verification = await verifyRegistrationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: rp.origins,
    expectedRPID: rp.rpID,
    requireUserVerification: true,
  });
  if (!verification.verified || !verification.registrationInfo) {
    throw new Error("Passkey registration could not be verified.");
  }
  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  await prisma.webAuthnCredential.create({
    data: {
      id: credential.id,
      userId: input.userId,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports: credential.transports ?? input.response.response.transports ?? [],
      nickname: (input.nickname ?? "Passkey").trim().slice(0, 80) || "Passkey",
    },
  });
  await recordSecurityAuditEvent({
    userId: input.userId,
    kind: "passkey.registered",
    detail: "A passkey was registered.",
  });
  return { credentialId: credential.id };
}

export async function beginPasskeyAuthentication(input: {
  origin: string;
  userId?: string | null;
  purpose?: "login" | "payment";
  bindingHash?: string | null;
}) {
  const rp = getWebAuthnRelyingParty();
  assertExpectedOrigin(input.origin, rp);
  const credentials = input.userId
    ? await prisma.webAuthnCredential.findMany({
        where: { userId: input.userId, revokedAt: null },
        select: { id: true, transports: true },
      })
    : [];
  const options = await generateAuthenticationOptions({
    rpID: rp.rpID,
    userVerification: "required",
    allowCredentials:
      credentials.length > 0
        ? credentials.map((row) => ({
            id: row.id,
            transports: Array.isArray(row.transports) ? (row.transports as never) : undefined,
          }))
        : undefined,
  });
  await storeChallenge({
    userId: input.userId ?? null,
    challenge: options.challenge,
    purpose: input.purpose ?? "login",
    rpId: rp.rpID,
    origin: input.origin,
    bindingHash: input.bindingHash ?? null,
  });
  return options;
}

export async function finishPasskeyAuthentication(input: {
  origin: string;
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  purpose?: "login" | "payment";
  expectedUserId?: string | null;
  bindingHash?: string | null;
}) {
  const rp = getWebAuthnRelyingParty();
  assertExpectedOrigin(input.origin, rp);
  await consumeChallenge({
    challenge: input.expectedChallenge,
    purpose: input.purpose ?? "login",
    userId: input.expectedUserId ?? null,
    bindingHash: input.bindingHash ?? null,
  });
  const stored = await prisma.webAuthnCredential.findUnique({
    where: { id: input.response.id },
  });
  if (!stored || stored.revokedAt) throw new Error("Unknown or revoked passkey.");
  if (input.expectedUserId && stored.userId !== input.expectedUserId) {
    throw new Error("This passkey does not belong to the signed-in account.");
  }
  const verification = await verifyAuthenticationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: rp.origins,
    expectedRPID: rp.rpID,
    credential: credentialFromRow(stored),
    requireUserVerification: true,
  });
  if (!verification.verified) throw new Error("Passkey assertion could not be verified.");
  const { newCounter, credentialDeviceType, credentialBackedUp } = verification.authenticationInfo;
  if (stored.counter > 0 && newCounter > 0 && newCounter <= stored.counter) {
    throw new Error("Passkey counter did not increase.");
  }
  await prisma.webAuthnCredential.update({
    where: { id: stored.id },
    data: {
      counter: newCounter,
      lastUsedAt: new Date(),
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
    },
  });
  await rememberTrustedDevice({
    userId: stored.userId,
    fingerprint: stored.id,
    label: stored.nickname,
  });
  await recordSecurityAuditEvent({
    userId: stored.userId,
    kind: input.purpose === "payment" ? "passkey.payment_asserted" : "passkey.authenticated",
    detail: "A passkey assertion was verified.",
  });
  return { userId: stored.userId, credentialId: stored.id };
}

export async function renamePasskey(userId: string, credentialId: string, nickname: string) {
  const updated = await prisma.webAuthnCredential.updateMany({
    where: { id: credentialId, userId, revokedAt: null },
    data: { nickname: nickname.trim().slice(0, 80) || "Passkey" },
  });
  if (updated.count !== 1) throw new Error("Passkey not found.");
}

export async function revokePasskey(userId: string, credentialId: string) {
  const updated = await prisma.webAuthnCredential.updateMany({
    where: { id: credentialId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count !== 1) throw new Error("Passkey not found.");
  await prisma.trustedDevice.updateMany({
    where: { userId, fingerprint: credentialId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await recordSecurityAuditEvent({
    userId,
    kind: "passkey.revoked",
    detail: "A passkey was revoked.",
  });
}

export async function issuePasskeyLoginTicket(userId: string): Promise<string> {
  const raw = randomBytes(24).toString("base64url");
  await prisma.passkeyLoginTicket.create({
    data: {
      userId,
      tokenHash: hashTicket(raw),
      expiresAt: new Date(Date.now() + LOGIN_TICKET_TTL_MS),
    },
  });
  return raw;
}

export async function consumePasskeyLoginTicket(raw: string) {
  const tokenHash = hashTicket(raw);
  const row = await prisma.passkeyLoginTicket.findUnique({ where: { tokenHash } });
  if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  const updated = await prisma.passkeyLoginTicket.updateMany({
    where: { id: row.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (updated.count !== 1) return null;
  const user = await prisma.user.findUnique({
    where: { id: row.userId },
    select: { id: true, email: true, name: true, role: true, status: true },
  });
  if (!user || user.status === "SUSPENDED") return null;
  return user;
}

export { bytesToBase64Url };
