/**
 * Software WebAuthn authenticator for isolated tests.
 * This is not a physical device and does not prove biometric hardware.
 */

import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { cborEncode } from "@/lib/webauthn/cbor-lite";

function sha256(data: Buffer | string): Buffer {
  return createHash("sha256").update(data).digest();
}

function coseEs256(publicKey: ReturnType<typeof generateKeyPairSync>["publicKey"]): Buffer {
  const jwk = publicKey.export({ format: "jwk" });
  if (!jwk.x || !jwk.y) throw new Error("P-256 JWK missing coordinates.");
  return cborEncode({
    "1": 2,
    "3": -7,
    "-1": 1,
    "-2": Buffer.from(jwk.x, "base64url"),
    "-3": Buffer.from(jwk.y, "base64url"),
  });
}

export class VirtualWebAuthnAuthenticator {
  readonly credentialId = randomBytes(16);
  private counter = 0;
  private readonly keys = generateKeyPairSync("ec", { namedCurve: "P-256" });

  get credentialIdBase64Url(): string {
    return this.credentialId.toString("base64url");
  }

  registrationResponse(input: { challenge: string; origin: string; rpID: string }) {
    const clientDataJSON = Buffer.from(
      JSON.stringify({
        type: "webauthn.create",
        challenge: input.challenge,
        origin: input.origin,
        crossOrigin: false,
      }),
      "utf8"
    );
    const cose = coseEs256(this.keys.publicKey);
    const authData = Buffer.concat([
      sha256(input.rpID),
      Buffer.from([0x45]),
      Buffer.alloc(4),
      Buffer.alloc(16),
      (() => {
        const len = Buffer.alloc(2);
        len.writeUInt16BE(this.credentialId.length);
        return len;
      })(),
      this.credentialId,
      cose,
    ]);
    const attestationObject = cborEncode({
      fmt: "none",
      attStmt: {},
      authData,
    });
    return {
      id: this.credentialIdBase64Url,
      rawId: this.credentialIdBase64Url,
      type: "public-key" as const,
      response: {
        clientDataJSON: clientDataJSON.toString("base64url"),
        attestationObject: attestationObject.toString("base64url"),
        transports: ["internal"],
      },
      clientExtensionResults: {},
    };
  }

  assertionResponse(input: { challenge: string; origin: string; rpID: string }) {
    this.counter += 1;
    const clientDataJSON = Buffer.from(
      JSON.stringify({
        type: "webauthn.get",
        challenge: input.challenge,
        origin: input.origin,
        crossOrigin: false,
      }),
      "utf8"
    );
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(this.counter);
    const authenticatorData = Buffer.concat([sha256(input.rpID), Buffer.from([0x05]), counter]);
    const signer = createSign("SHA256");
    signer.update(Buffer.concat([authenticatorData, sha256(clientDataJSON)]));
    const signature = signer.sign(this.keys.privateKey);
    return {
      id: this.credentialIdBase64Url,
      rawId: this.credentialIdBase64Url,
      type: "public-key" as const,
      response: {
        clientDataJSON: clientDataJSON.toString("base64url"),
        authenticatorData: authenticatorData.toString("base64url"),
        signature: signature.toString("base64url"),
        userHandle: undefined,
      },
      clientExtensionResults: {},
    };
  }
}
