import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import {
  acceptCelePalmConsent,
  getCelePalmConsentStore,
  withdrawCelePalmConsent,
} from "@/lib/celepalm/consent-store";
import { getCelePalmProvider } from "@/lib/celepalm/provider";
import {
  activateCelePalmDevice,
  authenticateCelePalmDevice,
  completeCelePalmEnrollment,
  consumeCelePalmChallenge,
  issueCelePalmChallenge,
  listCelePalmDevices,
  listCelePalmSecurityHistory,
  newSyntheticDeviceKeyRef,
  registerCelePalmDevice,
  revokeCelePalmDevice,
  startCelePalmEnrollment,
  withdrawCelePalmLifecycle,
} from "@/services/celepalm/lifecycle.service";

describe("CelePalm software lifecycle with synthetic fixtures", () => {
  const userId = `celepalm-synth-${randomUUID()}`;

  after(async () => {
    withdrawCelePalmConsent(getCelePalmConsentStore(), userId);
    await withdrawCelePalmLifecycle(userId).catch(() => undefined);
    await prisma.celePalmSecurityEvent.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.celePalmAuthChallenge.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.celePalmCredentialRef.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.celePalmEnrollment.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.celePalmDevice.deleteMany({ where: { ownerUserId: userId } }).catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
  });

  it("registers, activates, challenges, refuses matching, and revokes without storing templates", async () => {
    const provider = getCelePalmProvider();
    assert.equal(provider.recognizes, false);
    assert.equal(provider.livenessAvailable, false);
    assert.equal(provider.authorizesPayments, false);
    const match = await provider.match(userId);
    assert.equal(match.matched, false);

    acceptCelePalmConsent(getCelePalmConsentStore(), userId);
    const publicKeyRef = newSyntheticDeviceKeyRef();
    const device = await registerCelePalmDevice({
      ownerUserId: userId,
      label: "Synthetic reader",
      hardwareClass: "synthetic-fixture",
      publicKeyRef,
    });
    assert.equal(device.status, "REGISTERED");
    const active = await activateCelePalmDevice(userId, device.id);
    assert.equal(active.status, "ACTIVE");

    const enrollment = await startCelePalmEnrollment(userId, device.id);
    const completed = await completeCelePalmEnrollment(userId, enrollment.id);
    assert.equal(completed.matched, false);
    assert.equal(completed.credentialRef, null);
    assert.equal(completed.enrollment.status, "BLOCKED_MATCHER");

    const challenge = await issueCelePalmChallenge({
      userId,
      purpose: "device-auth",
      transactionRef: `txn-${userId}`,
    });
    const auth = await authenticateCelePalmDevice({
      ownerUserId: userId,
      deviceId: device.id,
      publicKeyRef,
      nonce: challenge.nonce,
      transactionRef: `txn-${userId}`,
    });
    assert.equal(auth.authenticated, true);
    assert.equal(auth.match.accepted, false);
    assert.equal(auth.match.authorizesPayments, false);
    await assert.rejects(() =>
      consumeCelePalmChallenge({ userId, nonce: challenge.nonce, transactionRef: `txn-${userId}` })
    );

    const replay = await issueCelePalmChallenge({
      userId,
      purpose: "payment",
      transactionRef: "bound-txn",
    });
    await assert.rejects(() =>
      consumeCelePalmChallenge({ userId, nonce: replay.nonce, transactionRef: "other-txn" })
    );

    const listed = await listCelePalmDevices(userId, 1, 20);
    assert.equal(listed.items.length, 1);
    const history = await listCelePalmSecurityHistory(userId, 1, 20);
    assert.ok(history.total >= 3);
    assert.ok(history.items.every((row) => !/template|embedding|image/i.test(row.detail)));

    const revoked = await revokeCelePalmDevice(userId, device.id);
    assert.equal(revoked.status, "REVOKED");
  });
});
