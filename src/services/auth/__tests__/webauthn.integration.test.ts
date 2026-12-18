import { isolatedSqlite } from "@/lib/webauthn/__tests__/isolated-sqlite-preload";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { prisma } from "@/lib/prisma";
import { forceLogoutUser } from "@/lib/auth";
import { VirtualWebAuthnAuthenticator } from "@/lib/webauthn/virtual-authenticator";
import {
  beginPasskeyAuthentication,
  beginPasskeyRegistration,
  consumePasskeyLoginTicket,
  finishPasskeyAuthentication,
  finishPasskeyRegistration,
  issuePasskeyLoginTicket,
  listPasskeys,
  revokePasskey,
} from "@/services/auth/webauthn.service";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";
import { listTrustedDevices, revokeTrustedDevice } from "@/lib/authorization/devices";

void isolatedSqlite;

const ORIGIN = "http://localhost:3000";

async function createUser(label: string) {
  const id = `wa_${label}_${randomUUID().slice(0, 8)}`;
  await prisma.user.create({
    data: {
      id,
      name: `WebAuthn ${label}`,
      email: `${id}@webauthn.test`,
      role: "ORGANIZER",
      status: "ACTIVE",
    },
  });
  return id;
}

async function register(userId: string, authenticator: VirtualWebAuthnAuthenticator) {
  const options = await beginPasskeyRegistration(userId, ORIGIN);
  await finishPasskeyRegistration({
    userId,
    origin: ORIGIN,
    nickname: "Lab passkey",
    expectedChallenge: options.challenge,
    response: authenticator.registrationResponse({
      challenge: options.challenge,
      origin: ORIGIN,
      rpID: "localhost",
    }),
  });
  return options;
}

after(async () => {
  await prisma.$disconnect();
});

test("passkey registration, login, replay, expiry, wrong user, and revocation", async () => {
  const userId = await createUser("owner");
  const otherId = await createUser("other");
  const authenticator = new VirtualWebAuthnAuthenticator();
  await register(userId, authenticator);

  const listed = await listPasskeys(userId);
  assert.equal(listed.total, 1);

  const loginOptions = await beginPasskeyAuthentication({ origin: ORIGIN, purpose: "login" });
  const assertion = authenticator.assertionResponse({
    challenge: loginOptions.challenge,
    origin: ORIGIN,
    rpID: "localhost",
  });
  const verified = await finishPasskeyAuthentication({
    origin: ORIGIN,
    response: assertion,
    expectedChallenge: loginOptions.challenge,
    purpose: "login",
  });
  assert.equal(verified.userId, userId);

  await assert.rejects(
    () =>
      finishPasskeyAuthentication({
        origin: ORIGIN,
        response: assertion,
        expectedChallenge: loginOptions.challenge,
        purpose: "login",
      }),
    /already been used/
  );

  const expired = await beginPasskeyAuthentication({ origin: ORIGIN, purpose: "login" });
  await prisma.webAuthnChallenge.update({
    where: { challenge: expired.challenge },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await assert.rejects(
    () =>
      finishPasskeyAuthentication({
        origin: ORIGIN,
        response: authenticator.assertionResponse({
          challenge: expired.challenge,
          origin: ORIGIN,
          rpID: "localhost",
        }),
        expectedChallenge: expired.challenge,
        purpose: "login",
      }),
    /expired/
  );

  const wrongUserOptions = await beginPasskeyAuthentication({
    origin: ORIGIN,
    userId: otherId,
    purpose: "login",
  });
  await assert.rejects(
    () =>
      finishPasskeyAuthentication({
        origin: ORIGIN,
        response: authenticator.assertionResponse({
          challenge: wrongUserOptions.challenge,
          origin: ORIGIN,
          rpID: "localhost",
        }),
        expectedChallenge: wrongUserOptions.challenge,
        purpose: "login",
        expectedUserId: otherId,
      }),
    /does not belong|not belong|Unknown/
  );

  const devices = await listTrustedDevices(userId);
  assert.ok(devices.total >= 1);
  await revokeTrustedDevice(userId, devices.items[0]!.id);

  const ticket = await issuePasskeyLoginTicket(userId);
  const consumed = await consumePasskeyLoginTicket(ticket);
  assert.equal(consumed?.id, userId);
  assert.equal(await consumePasskeyLoginTicket(ticket), null);

  await forceLogoutUser(userId);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionInvalidatedAt: true } });
  assert.ok(user?.sessionInvalidatedAt);

  await revokePasskey(userId, authenticator.credentialIdBase64Url);
  const afterRevoke = await listPasskeys(userId);
  assert.equal(afterRevoke.total, 0);
  const revokedLogin = await beginPasskeyAuthentication({ origin: ORIGIN, purpose: "login" });
  await assert.rejects(
    () =>
      finishPasskeyAuthentication({
        origin: ORIGIN,
        response: authenticator.assertionResponse({
          challenge: revokedLogin.challenge,
          origin: ORIGIN,
          rpID: "localhost",
        }),
        expectedChallenge: revokedLogin.challenge,
        purpose: "login",
      }),
    /revoked|Unknown/
  );
});

test("payment passkey challenges stay bound to transaction details", async () => {
  const userId = await createUser("payer");
  const authenticator = new VirtualWebAuthnAuthenticator();
  await register(userId, authenticator);
  const detailsHash = hashTransactionAuthorizationDetails({
    payerUserId: userId,
    recipientUserId: "recipient-a",
    amountMinor: "500",
    currency: "GHS",
    feeMinor: "0",
    paymentSource: "WALLET",
    action: "INTERNAL_TRANSFER",
    purpose: "INTERNAL_TRANSFER",
  });
  const changedHash = hashTransactionAuthorizationDetails({
    payerUserId: userId,
    recipientUserId: "recipient-a",
    amountMinor: "900",
    currency: "GHS",
    feeMinor: "0",
    paymentSource: "WALLET",
    action: "INTERNAL_TRANSFER",
    purpose: "INTERNAL_TRANSFER",
  });
  const options = await beginPasskeyAuthentication({
    origin: ORIGIN,
    userId,
    purpose: "payment",
    bindingHash: detailsHash,
  });
  const assertion = authenticator.assertionResponse({
    challenge: options.challenge,
    origin: ORIGIN,
    rpID: "localhost",
  });
  await assert.rejects(
    () =>
      finishPasskeyAuthentication({
        origin: ORIGIN,
        response: assertion,
        expectedChallenge: options.challenge,
        purpose: "payment",
        expectedUserId: userId,
        bindingHash: changedHash,
      }),
    /not bound to this transaction/
  );
});

test("incorrect origin is refused before registration", async () => {
  const userId = await createUser("origin");
  await assert.rejects(() => beginPasskeyRegistration(userId, "https://evil.example"), /Unexpected/);
});
