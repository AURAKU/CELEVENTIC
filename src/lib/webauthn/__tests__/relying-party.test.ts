import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertExpectedOrigin,
  getWebAuthnRelyingParty,
} from "@/lib/webauthn/relying-party";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";
import { assessPalmResearchFrame } from "@/lib/celepalm/palm-research-harness";
import { hashPaymentPin, verifyPaymentPinHash } from "@/services/celewallet/payment-auth.service";
import { hashPassword, verifyPassword, isBcryptHash } from "@/lib/auth/password";
import { VirtualWebAuthnAuthenticator } from "@/lib/webauthn/virtual-authenticator";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";

describe("WebAuthn relying party and authorization hashes", () => {
  it("uses localhost only outside public production", () => {
    const rp = getWebAuthnRelyingParty({
      NODE_ENV: "development",
      NEXTAUTH_URL: "http://localhost:3000",
    });
    assert.equal(rp.rpID, "localhost");
    assert.equal(rp.publicProduction, false);
    assert.ok(rp.origins.includes("http://localhost:3000"));
  });

  it("refuses localhost relying-party IDs and origins in public production", () => {
    assert.throws(
      () =>
        getWebAuthnRelyingParty({
          NODE_ENV: "production",
          NEXTAUTH_URL: "https://www.celeventic.com",
          CELE_WEBAUTHN_RP_ID: "localhost",
        }),
      /cannot be localhost/
    );
    const rp = getWebAuthnRelyingParty({
      NODE_ENV: "production",
      NEXTAUTH_URL: "https://www.celeventic.com",
    });
    assert.equal(rp.rpID, "www.celeventic.com");
    assert.deepEqual(rp.origins, ["https://www.celeventic.com"]);
    assert.equal(rp.enrollmentEnabled, false);
    assert.throws(() => assertExpectedOrigin("http://localhost:3000", rp), /not permitted|Unexpected/);
    assert.throws(() => assertExpectedOrigin("https://evil.example", rp), /Unexpected/);
  });

  it("changes the transaction binding hash when amount or recipient changes", () => {
    const base = {
      payerUserId: "payer",
      recipientUserId: "recipient",
      amountMinor: "500",
      currency: "GHS",
      feeMinor: "0",
      paymentSource: "WALLET",
      action: "INTERNAL_TRANSFER",
      purpose: "INTERNAL_TRANSFER",
    };
    const original = hashTransactionAuthorizationDetails(base);
    assert.notEqual(original, hashTransactionAuthorizationDetails({ ...base, amountMinor: "501" }));
    assert.notEqual(original, hashTransactionAuthorizationDetails({ ...base, recipientUserId: "other" }));
  });

  it("never treats research framing as identity or payment authority", () => {
    const observation = assessPalmResearchFrame({
      handDetected: true,
      lightingOk: true,
      motionLow: true,
    });
    assert.equal(observation.identityVerified, false);
    assert.equal(observation.paymentAuthorized, false);
  });

  it("stores payment PINs and passwords as hashes only", async () => {
    const pinHash = hashPaymentPin("2580");
    assert.equal(pinHash.includes("2580"), false);
    assert.equal(verifyPaymentPinHash("2580", pinHash), true);
    assert.equal(verifyPaymentPinHash("2581", pinHash), false);
    const passwordHash = await hashPassword("CorrectHorse9!");
    assert.equal(isBcryptHash(passwordHash), true);
    assert.equal(await verifyPassword("CorrectHorse9!", passwordHash), true);
    assert.equal(await verifyPassword("wrong-password", passwordHash), false);
  });

  it("verifies a virtual authenticator without claiming physical-device evidence", async () => {
    const authenticator = new VirtualWebAuthnAuthenticator();
    const registration = await generateRegistrationOptions({
      rpName: "Celeventic",
      rpID: "localhost",
      userName: "user@example.test",
      userID: new TextEncoder().encode("user-1"),
      attestationType: "none",
      authenticatorSelection: { userVerification: "required" },
    });
    const attestation = authenticator.registrationResponse({
      challenge: registration.challenge,
      origin: "http://localhost:3000",
      rpID: "localhost",
    });
    const verified = await verifyRegistrationResponse({
      response: attestation,
      expectedChallenge: registration.challenge,
      expectedOrigin: "http://localhost:3000",
      expectedRPID: "localhost",
      requireUserVerification: true,
    });
    assert.equal(verified.verified, true);
    assert.ok(verified.registrationInfo);

    const authentication = await generateAuthenticationOptions({
      rpID: "localhost",
      userVerification: "required",
    });
    const assertion = authenticator.assertionResponse({
      challenge: authentication.challenge,
      origin: "http://localhost:3000",
      rpID: "localhost",
    });
    const authVerified = await verifyAuthenticationResponse({
      response: assertion,
      expectedChallenge: authentication.challenge,
      expectedOrigin: "http://localhost:3000",
      expectedRPID: "localhost",
      credential: {
        id: verified.registrationInfo.credential.id,
        publicKey: verified.registrationInfo.credential.publicKey,
        counter: verified.registrationInfo.credential.counter,
      },
      requireUserVerification: true,
    });
    assert.equal(authVerified.verified, true);

    await assert.rejects(() =>
      verifyAuthenticationResponse({
        response: {
          ...assertion,
          response: {
            ...assertion.response,
            clientDataJSON: Buffer.from(
              JSON.stringify({
                type: "webauthn.get",
                challenge: authentication.challenge,
                origin: "https://evil.example",
                crossOrigin: false,
              })
            ).toString("base64url"),
          },
        },
        expectedChallenge: authentication.challenge,
        expectedOrigin: "http://localhost:3000",
        expectedRPID: "localhost",
        credential: {
          id: verified.registrationInfo!.credential.id,
          publicKey: verified.registrationInfo!.credential.publicKey,
          counter: authVerified.authenticationInfo.newCounter,
        },
        requireUserVerification: true,
      })
    );
  });
});
